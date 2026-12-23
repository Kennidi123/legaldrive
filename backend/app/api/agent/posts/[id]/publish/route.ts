import { NextRequest, NextResponse } from 'next/server'
import { checkAgentKey } from '@/lib/agentAuth'
import { getPayloadInstance } from '@/lib/apiHelpers'

export const dynamic = 'force-dynamic'

const MAX_PER_DAY = 10

/**
 * Publica UM rascunho, agora. É a resposta "PUBLICAR <número>" da equipe no WhatsApp.
 *
 * Usa uma chave separada (AGENT_PUBLISH_KEY), que os agentes de IA não recebem: quem
 * decide é uma pessoa. A rota não edita texto, não agenda, não tira do ar e não apaga.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = checkAgentKey(req, 'AGENT_PUBLISH_KEY')
  if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status })

  const { id } = await params
  if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ error: 'Número inválido' }, { status: 400 })

  try {
    const payload = await getPayloadInstance()
    const { docs } = await payload.find({ collection: 'posts', where: { id: { equals: Number(id) } }, limit: 1, depth: 1 })
    const post: any = docs[0]
    if (!post) return NextResponse.json({ error: `Não existe notícia com o número ${id}` }, { status: 404 })

    const site = (process.env.NEXT_PUBLIC_FRONTEND_URL || '').replace(/\/$/, '')
    const result = { id: post.id, title: post.title, url: `${site}/${post.category?.slug}/${post.slug}` }
    if (post.status === 'published') return NextResponse.json({ ...result, alreadyPublished: true })

    const missing = [
      !post.category?.slug && 'categoria',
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
      data: { status: 'published', publishedAt: new Date().toISOString() } as any,
    })
    return NextResponse.json(result)
  } catch (err) {
    console.error('[agent] falha ao publicar', err)
    return NextResponse.json({ error: 'Erro ao publicar' }, { status: 500 })
  }
}
