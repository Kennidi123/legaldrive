const BASE = (process.env.NEXT_PUBLIC_PAYLOAD_URL || 'http://localhost:3001').replace(/\/$/, '')

type PayloadList = { docs: any[]; totalDocs: number }

// "Agora" arredondado ao minuto — habilita o agendamento: posts com publishedAt
// no futuro só aparecem quando a hora chega. Arredondar ao minuto preserva o cache de 60s.
function nowParam() {
  const d = new Date()
  d.setSeconds(0, 0)
  return encodeURIComponent(d.toISOString())
}

/** Sinaliza que o backend não respondeu (rede, timeout, 5xx, resposta não-JSON). */
export class BackendUnavailableError extends Error {
  constructor(path: string) {
    super(`Backend indisponível: ${path}`)
    this.name = 'BackendUnavailableError'
  }
}

/**
 * Busca estrita: lança BackendUnavailableError quando o backend falha.
 * Usada onde é preciso distinguir "não existe" (→ 404) de "API fora" (→ 5xx):
 * devolver 404 numa queda da API faria o Google desindexar páginas reais.
 */
async function getStrict<T>(path: string): Promise<T> {
  let res: Response
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    res = await fetch(`${BASE}${path}`, {
      next: { revalidate: 60 },
      signal: controller.signal,
    })
    clearTimeout(timer)
  } catch {
    throw new BackendUnavailableError(path)
  }
  if (!res.ok) throw new BackendUnavailableError(path)
  // Só tenta parsear quando a resposta é realmente JSON. Se o backend estiver
  // fora (ou a URL apontar para algo que devolve HTML com status 200), evita o
  // crash "Unexpected token '<' ... is not valid JSON".
  const contentType = res.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) throw new BackendUnavailableError(path)
  try {
    return (await res.json()) as T
  } catch {
    throw new BackendUnavailableError(path)
  }
}

/** Busca tolerante: devolve null em qualquer falha (listas, sidebars, etc.). */
async function get<T>(path: string): Promise<T | null> {
  try {
    return await getStrict<T>(path)
  } catch { return null }
}

export async function getFeaturedPosts(limit = 4) {
  return get<PayloadList>(`/api/posts?where[featured][equals]=true&where[status][equals]=published&where[publishedAt][less_than_equal]=${nowParam()}&depth=2&limit=${limit}&sort=-publishedAt`)
}

export async function getLatestPosts(limit = 8) {
  return get<PayloadList>(`/api/posts?where[status][equals]=published&where[publishedAt][less_than_equal]=${nowParam()}&depth=2&limit=${limit}&sort=-publishedAt`)
}

/** Destaque Principal da Home (post mais recente com featureLevel = principal). */
export async function getMainFeatured() {
  const res = await get<PayloadList>(`/api/posts?where[featureLevel][equals]=principal&where[status][equals]=published&where[publishedAt][less_than_equal]=${nowParam()}&depth=2&limit=1&sort=-publishedAt`)
  return res?.docs?.[0] ?? null
}

/** Busca posts publicados por termo (título ou resumo). */
export async function searchPosts(query: string, limit = 24) {
  const q = encodeURIComponent(query)
  return get<PayloadList>(
    `/api/posts?where[and][0][status][equals]=published` +
      `&where[and][1][or][0][title][like]=${q}` +
      `&where[and][1][or][1][excerpt][like]=${q}` +
      `&where[and][2][publishedAt][less_than_equal]=${nowParam()}` +
      `&depth=2&limit=${limit}&sort=-publishedAt`,
  )
}

export async function getCategories(limit = 50) {
  return get<PayloadList>(`/api/categories?limit=${limit}&sort=name`)
}

/**
 * Categoria pelo slug. null = não existe. Com { strict: true }, lança
 * BackendUnavailableError se a API falhar (em vez de confundir com "não existe").
 */
export async function getCategoryBySlug(slug: string, opts: { strict?: boolean } = {}) {
  const path = `/api/categories?where[slug][equals]=${encodeURIComponent(slug)}&limit=1`
  const res = opts.strict ? await getStrict<PayloadList>(path) : await get<PayloadList>(path)
  return res?.docs?.[0] ?? null
}

export async function getPostsByCategory(categorySlug: string, limit = 12) {
  return get<PayloadList>(`/api/posts?where[category.slug][equals]=${encodeURIComponent(categorySlug)}&where[status][equals]=published&where[publishedAt][less_than_equal]=${nowParam()}&depth=2&limit=${limit}&sort=-publishedAt`)
}

export async function getPostBySlug(slug: string, depth = 2, opts: { strict?: boolean } = {}) {
  // Slugs com acento (ex.: "prorrogação") podem chegar em forma Unicode diferente
  // da que está no banco (NFC vs NFD), causando 404. Tentamos as variações.
  const variants = Array.from(new Set([slug, slug.normalize('NFC'), slug.normalize('NFD')]))
  for (const s of variants) {
    const path = `/api/posts?where[slug][equals]=${encodeURIComponent(s)}&where[status][equals]=published&where[publishedAt][less_than_equal]=${nowParam()}&depth=${depth}&limit=1`
    const res = opts.strict ? await getStrict<PayloadList>(path) : await get<PayloadList>(path)
    if (res?.docs?.[0]) return res.docs[0]
  }
  return null
}

/** Rascunho para /previa/<id>. Sem cache: a revisão precisa ver a última versão. null = link inválido. */
export async function getPreviewPost(id: string, token: string) {
  const path = `/api/agent/preview/${encodeURIComponent(id)}`
  const res = await fetch(`${BASE}${path}?t=${encodeURIComponent(token)}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null)
  if (res?.status === 404) return null
  if (!res?.ok) throw new BackendUnavailableError(path)
  return res.json()
}

export async function getAllPublishedPosts(limit = 500) {
  return get<PayloadList>(`/api/posts?where[status][equals]=published&where[publishedAt][less_than_equal]=${nowParam()}&depth=1&limit=${limit}`)
}

/**
 * Notícias publicadas a partir de `since` (para o sitemap do Google Notícias,
 * que só aceita matérias dos últimos 2 dias). depth=1 traz a categoria (slug da URL).
 */
export async function getPostsPublishedSince(since: Date, limit = 1000) {
  const desde = encodeURIComponent(since.toISOString())
  return get<PayloadList>(
    `/api/posts?where[status][equals]=published` +
      `&where[publishedAt][greater_than_equal]=${desde}` +
      `&where[publishedAt][less_than_equal]=${nowParam()}` +
      `&depth=1&limit=${limit}&sort=-publishedAt`,
  )
}

export async function getRelatedPosts(categorySlug: string, excludeId: string | number, limit = 3) {
  return get<PayloadList>(`/api/posts?where[category.slug][equals]=${encodeURIComponent(categorySlug)}&where[status][equals]=published&where[publishedAt][less_than_equal]=${nowParam()}&where[id][not_equals]=${excludeId}&depth=2&limit=${limit}&sort=-publishedAt`)
}

export async function getVideos(limit = 50) {
  return get<PayloadList>(`/api/videos?limit=${limit}&sort=-publishedAt`)
}
