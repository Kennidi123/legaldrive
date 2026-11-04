import { siteUrl } from '@/lib/seo'

/** Escapa texto para dentro de XML (títulos, URLs). */
export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Slug da categoria de um post (depth >= 1), ou null se não houver. */
export function categorySlugOf(post: any): string | null {
  const cat = post?.category
  if (cat && typeof cat === 'object' && typeof cat.slug === 'string' && cat.slug) return cat.slug
  return null
}

/**
 * URL absoluta e canônica da notícia (/[categoria]/[slug]), com o slug
 * percent-encoded (slugs com acento). null quando a notícia não tem rota real.
 */
export function postAbsoluteUrl(post: any): string | null {
  const catSlug = categorySlugOf(post)
  if (!catSlug || typeof post?.slug !== 'string' || !post.slug) return null
  return `${siteUrl}/${encodeURIComponent(catSlug)}/${encodeURIComponent(post.slug)}`
}

/** Resposta XML com cache curto no proxy (o conteúdo muda a cada publicação). */
export function xmlResponse(body: string): Response {
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
      'X-Robots-Tag': 'noindex',
    },
  })
}
