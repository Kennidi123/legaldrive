import { NextRequest, NextResponse } from 'next/server'
import { getPayloadInstance } from '@/lib/apiHelpers'
import { checkPreviewToken } from '@/lib/previewToken'

export const dynamic = 'force-dynamic'

const noStore = { 'Cache-Control': 'no-store' }

/** Rascunho para a página /previa/<id> do site. Só leitura e só com o código do link (?t=). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const notFound = () => NextResponse.json({ error: 'Prévia não encontrada' }, { status: 404, headers: noStore })
  try {
    if (!/^\d{1,9}$/.test(id) || !checkPreviewToken(id, req.nextUrl.searchParams.get('t') || '')) return notFound()
    const payload = await getPayloadInstance()
    const { docs } = await payload.find({ collection: 'posts', where: { id: { equals: Number(id) } }, limit: 1, depth: 2 })
    return docs.length ? NextResponse.json(docs[0], { headers: noStore }) : notFound()
  } catch (err) {
    console.error('[agent] falha na prévia', err)
    return NextResponse.json({ error: 'Erro ao abrir a prévia' }, { status: 500, headers: noStore })
  }
}
