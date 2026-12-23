import crypto from 'crypto'

/**
 * Autenticação do AGENTE de notícias (Hermes) nas rotas /api/agent/*.
 *
 * Usa uma chave própria (env AGENT_API_KEY), e não um login do CMS: qualquer usuário
 * do Payload pode editar, publicar e apagar tudo, enquanto esta chave só alcança as
 * rotas do agente — que apenas leem a lista de notícias, enviam imagens e criam
 * RASCUNHOS. Publicar exige outra chave (AGENT_PUBLISH_KEY), que só o comando
 * "PUBLICAR <número>" do WhatsApp usa. Sem a variável (ou com chave curta), as rotas ficam desligadas.
 */
const MIN_KEY_LENGTH = 32

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest()

/** Devolve null quando autorizado, ou o erro a responder. */
export function checkAgentKey(
  req: Request,
  envName: 'AGENT_API_KEY' | 'AGENT_PUBLISH_KEY' = 'AGENT_API_KEY',
): { status: number; error: string } | null {
  const expected = process.env[envName] || ''
  if (expected.length < MIN_KEY_LENGTH) return { status: 503, error: 'Acesso do agente desativado' }

  const received = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1] || ''
  // Compara os hashes: tamanho fixo e tempo constante.
  if (!crypto.timingSafeEqual(sha256(received), sha256(expected))) return { status: 401, error: 'Não autorizado' }
  return null
}
