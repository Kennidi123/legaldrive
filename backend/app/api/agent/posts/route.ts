import { NextRequest, NextResponse } from 'next/server'
import { checkAgentKey } from '@/lib/agentAuth'
import { getPayloadInstance, getPool } from '@/lib/apiHelpers'
import { cleanUrl, markdownToLexical } from '@/lib/markdownToLexical'
import { previewToken } from '@/lib/previewToken'

export const dynamic = 'force-dynamic'

/** Rascunhos parados ao mesmo tempo. Freia o agente se ninguém estiver revisando. */
const MAX_PENDING_DRAFTS = 20
const MIN_WORDS = 250

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

const slugify = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Lista categorias e notícias existentes, para o agente não repetir pauta. */
export async function GET(req: NextRequest) {
  const denied = checkAgentKey(req)
  if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status })

  try {
    const payload = await getPayloadInstance()
    const [categories, posts] = await Promise.all([
      payload.find({ collection: 'categories', limit: 100, depth: 0, sort: 'name' }),
      payload.find({ collection: 'posts', limit: 200, depth: 1, sort: '-createdAt' }),
    ])
    return NextResponse.json({
      categories: categories.docs.map((c: any) => ({ slug: c.slug, name: c.name })),
      posts: posts.docs.map((p: any) => ({
        id: p.id, title: p.title, excerpt: p.excerpt, status: p.status, publishedAt: p.publishedAt ?? null,
        path: `/${p.category?.slug}/${p.slug}`,
      })),
    })
  } catch (err) {
    console.error('[agent] falha ao listar notícias', err)
    return NextResponse.json({ error: 'Erro ao listar as notícias' }, { status: 500 })
  }
}

/**
 * Cria uma notícia SEMPRE como rascunho — publicar é decisão de uma pessoa no CMS.
 * Campos como status, publishedAt e featureLevel são ignorados se vierem no corpo.
 *
 * { title, excerpt, category (slug), slug?,
 *   image: { cover, medium, square }            ids de POST /api/agent/images
 *   sections: [{ markdown, image?: { id, caption } }],
 *   sources: [{ url, label? }], seo?: { metaTitle, metaDesc } }
 */
export async function POST(req: NextRequest) {
  const denied = checkAgentKey(req)
  if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status })

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'JSON inválido' }, { status: 400 })

  try {
    const payload = await getPayloadInstance()
    const pool = await getPool()
    if (!pool) return NextResponse.json({ error: 'Indisponível' }, { status: 503 })

    // Junta todos os problemas numa resposta só, para o agente corrigir de uma vez.
    const errors: string[] = []

    const title = str(body.title)
    if (title.length < 15 || title.length > 110) errors.push('title: use de 15 a 110 caracteres')
    const slug = slugify(str(body.slug) || title)
    if (!slug) errors.push('slug: inválido')
    const excerpt = str(body.excerpt)
    if (excerpt.length < 50 || excerpt.length > 300) errors.push('excerpt: use de 50 a 300 caracteres')

    const metaTitle = str(body.seo?.metaTitle)
    const metaDesc = str(body.seo?.metaDesc)
    if (metaTitle.length > 70) errors.push('seo.metaTitle: máximo de 70 caracteres')
    if (metaDesc.length > 160) errors.push('seo.metaDesc: máximo de 160 caracteres')

    const sections: any[] = Array.isArray(body.sections) ? body.sections : []
    const fullText = sections.map((s) => str(s?.markdown)).join('\n')
    const words = fullText.split(/\s+/).filter(Boolean).length
    if (words < MIN_WORDS) errors.push(`sections: texto com ${words} palavras; mínimo de ${MIN_WORDS}`)
    if (/^[#*\s]*CTA\b/m.test(fullText)) errors.push('sections: remova a marcação "CTA" do texto')

    const sources: { url: string; label?: string }[] = []
    for (const item of Array.isArray(body.sources) ? body.sources : []) {
      const url = cleanUrl(item?.url)
      const label = str(item?.label)
      if (!url || url.includes(';')) errors.push('sources: cada item precisa de uma única URL http(s)')
      else if (!sources.some((s) => s.url === url)) sources.push(label ? { url, label } : { url })
    }
    if (!sources.length) errors.push('sources: informe ao menos uma fonte')

    // Imagens entram por id, nunca por URL: assim só vale o que foi enviado ao próprio site.
    const imageIds = [
      body.image?.cover, body.image?.medium, body.image?.square,
      ...sections.filter((s) => s?.image).map((s) => s.image.id),
    ]
    if (imageIds.some((id) => !Number.isInteger(id) || id <= 0 || id > 2147483647)) {
      errors.push('image: envie os ids cover, medium e square (e o id de cada imagem das seções)')
    } else {
      const unique = [...new Set(imageIds)]
      const found = await pool
        .query('SELECT id FROM uploaded_images WHERE id = ANY($1::int[])', [unique])
        .catch((err: any) => {
          if (err?.code === '42P01') return { rows: [] } // tabela ainda não existe: nenhuma imagem enviada
          throw err
        })
      if (found.rows.length !== unique.length) errors.push('image: há id de imagem que não existe')
    }

    const categories = await payload.find({ collection: 'categories', limit: 100, depth: 0 })
    const category = categories.docs.find((c: any) => c.slug === str(body.category))
    if (!category) errors.push(`category: use um destes: ${categories.docs.map((c: any) => c.slug).join(', ')}`)

    if (errors.length) return NextResponse.json({ error: 'Notícia recusada', details: errors }, { status: 400 })

    const same = await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
    if (same.docs.length) return NextResponse.json({ error: `Já existe notícia com o slug "${slug}"` }, { status: 409 })

    const pending = await payload.count({ collection: 'posts', where: { status: { equals: 'draft' } } })
    if (pending.totalDocs >= MAX_PENDING_DRAFTS) {
      return NextResponse.json({ error: `Há ${pending.totalDocs} rascunhos aguardando revisão` }, { status: 429 })
    }

    const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '')
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host
    const base = (process.env.BACKEND_PUBLIC_URL || `${proto}://${host}`).replace(/\/$/, '')
    const imageUrl = (id: number) => `${base}/api/image/${id}`

    const noMedia = { tipo: 'none', images: [], imageUrl: '', caption: '', video: '' }
    const serialized = sections
      .filter((s) => str(s?.markdown) || s?.image)
      .map((s) => {
        const content = markdownToLexical(str(s.markdown))
        if (!s.image) return { content, media: noMedia }
        const url = imageUrl(s.image.id)
        const caption = str(s.image.caption).slice(0, 200)
        return { content, media: { tipo: 'image', images: [{ url, caption }], imageUrl: url, caption, video: '' } }
      })

    const doc: any = await payload.create({
      collection: 'posts',
      data: {
        title, slug, excerpt,
        status: 'draft',
        featureLevel: 'normal',
        category: category!.id,
        sections: serialized,
        content: serialized[0].content, // legado: 1ª seção, como o CMS faz
        coverImageUrl: imageUrl(body.image.cover),
        coverImageMediumUrl: imageUrl(body.image.medium),
        coverImageSquareUrl: imageUrl(body.image.square),
        sources,
        seo: { metaTitle: metaTitle || undefined, metaDesc: metaDesc || undefined },
        readingTime: Math.max(1, Math.round(words / 200)),
      } as any,
    })

    const site = (process.env.NEXT_PUBLIC_FRONTEND_URL || '').replace(/\/$/, '')
    return NextResponse.json(
      {
        id: doc.id, status: doc.status, slug: doc.slug, editUrl: `${site}/admin/posts/${doc.id}`,
        previewUrl: `${site}/previa/${doc.id}?t=${previewToken(doc.id)}`,
      },
      { status: 201 },
    )
  } catch (err) {
    console.error('[agent] falha ao criar rascunho', err)
    return NextResponse.json({ error: 'Erro ao criar o rascunho' }, { status: 500 })
  }
}
