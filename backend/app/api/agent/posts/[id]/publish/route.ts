import { NextRequest, NextResponse } from 'next/server'
import { checkAgentKey } from '@/lib/agentAuth'
import { getPayloadInstance } from '@/lib/apiHelpers'

export const dynamic = 'force-dynamic'

const MAX_PER_DAY = 10
const LEVELS = ['normal', 'destaque', 'principal']

/**
 * Publica UM rascunho, agora. É a resposta "PUBLICAR <número>" da equipe no WhatsApp.
 *
 * Usa uma chave separada (AGENT_PUBLISH_KEY), que os agentes de IA não recebem: quem
 * decide é uma pessoa. O corpo pode trazer { category?: slug, featureLevel? }, escolhidos na
 * mesma mensagem; sem eles, vale o que está no rascunho. A rota não edita texto, não agenda, não tira do ar e não apaga.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = checkAgentKey(req, 'AGENT_PUBLISH_KEY')
  if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status })

  const { id } = await params
  if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ error: 'Número inválido' }, { status: 400 })

  const body = await req.json().catch(() => null)
  const level = body?.featureLevel ?? null
  if (level !== null && !LEVELS.includes(level)) {
    return NextResponse.json({ error: `Destaque inválido: use ${LEVELS.join(', ')}` }, { status: 400 })
  }

  try {
    const payload = await getPayloadInstance()
    const { docs } = await payload.find({ collection: 'posts', where: { id: { equals: Number(id) } }, limit: 1, depth: 1 })
    const post: any = docs[0]
    if (!post) return NextResponse.json({ error: `Não existe notícia com o número ${id}` }, { status: 404 })

    const site = (process.env.NEXT_PUBLIC_FRONTEND_URL || '').replace(/\/$/, '')
    const describe = (category: any, featureLevel: string) => ({
      id: post.id, title: post.title, url: `${site}/${category?.slug}/${post.slug}`, category: category?.name, featureLevel,
    })
    // Já no ar: não muda nada, para o endereço divulgado continuar valendo.
    if (post.status === 'published') {
      return NextResponse.json({ ...describe(post.category, post.featureLevel), alreadyPublished: true })
    }

    let category = post.category
    if (body?.category) {
      const found = await payload.find({
        collection: 'categories', where: { slug: { equals: String(body.category) } }, limit: 1, depth: 0,
      })
      if (!found.docs.length) return NextResponse.json({ error: 'Categoria não existe no site' }, { status: 400 })
      category = found.docs[0]
    }

    const missing = [
      !category?.slug && 'categoria',
      !post.excerpt && 'resumo',
      !post.coverImageUrl && !post.coverImage && 'capa',
      !post.sections?.length && !post.content && 'texto',
    ].filter(Boolean)
    if (missing.length) return NextResponse.json({ error: `Falta preencher: ${missing.join(', ')}` }, { status: 409 })

    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const recent = await payload.count({
      collection: 'posts',
      where: { and: [{ status: { equals: 'published' } }, { publishedAt: { greater_than: dayAgo } }] },
    })
    if (recent.totalDocs >= MAX_PER_DAY) {
      return NextResponse.json({ error: `Limite de ${MAX_PER_DAY} publicações por dia atingido` }, { status: 429 })
    }

    await payload.update({
      collection: 'posts',
      id: post.id,
      data: {
        status: 'published', publishedAt: new Date().toISOString(), category: category.id,
        ...(level ? { featureLevel: level } : {}),
      } as any,
    })
    return NextResponse.json(describe(category, level || post.featureLevel || 'normal'))
  } catch (err) {
    console.error('[agent] falha ao publicar', err)
    return NextResponse.json({ error: 'Erro ao publicar' }, { status: 500 })
  }
}
