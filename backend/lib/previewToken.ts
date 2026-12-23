import crypto from 'crypto'

/**
 * Código secreto do link de prévia: abre UM rascunho, só para leitura, sem login do CMS.
 * Derivado do PAYLOAD_SECRET, então não precisa ser guardado no banco.
 */
export function previewToken(id: string | number): string {
  const secret = process.env.PAYLOAD_SECRET
  if (!secret) throw new Error('PAYLOAD_SECRET ausente')
  return crypto.createHmac('sha256', secret).update(`previa:${id}`).digest('hex').slice(0, 40)
}

export function checkPreviewToken(id: string | number, received: string): boolean {
  const hash = (value: string) => crypto.createHash('sha256').update(value).digest()
  return crypto.timingSafeEqual(hash(received), hash(previewToken(id)))
}
