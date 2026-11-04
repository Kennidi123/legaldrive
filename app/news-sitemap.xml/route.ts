import { getPostsPublishedSince } from '@/lib/payload-api'
import { siteName } from '@/lib/seo'
import { postAbsoluteUrl, xmlEscape, xmlResponse } from '@/lib/sitemap-xml'

// Sitemap do Google Notícias. Regras do Google: só matérias publicadas nos
// últimos 2 dias, no máximo 1000 URLs, com nome da publicação, idioma, data e
// título. Fica vazio (mas válido) quando não há notícia recente — é o esperado.
export const dynamic = 'force-dynamic'

const DOIS_DIAS_MS = 2 * 24 * 60 * 60 * 1000

export async function GET() {
  const desde = new Date(Date.now() - DOIS_DIAS_MS)
  const result = await getPostsPublishedSince(desde, 1000)
  const posts: any[] = result?.docs || []

  const urls = posts.flatMap((post) => {
    const loc = postAbsoluteUrl(post)
    const publishedAt = post?.publishedAt ? new Date(post.publishedAt) : null
    if (!loc || !publishedAt || Number.isNaN(publishedAt.getTime()) || !post?.title) return []
    return [
      '  <url>\n' +
        `    <loc>${xmlEscape(loc)}</loc>\n` +
        '    <news:news>\n' +
        '      <news:publication>\n' +
        `        <news:name>${xmlEscape(siteName)}</news:name>\n` +
        '        <news:language>pt</news:language>\n' +
        '      </news:publication>\n' +
        `      <news:publication_date>${publishedAt.toISOString()}</news:publication_date>\n` +
        `      <news:title>${xmlEscape(String(post.title))}</news:title>\n` +
        '    </news:news>\n' +
        '  </url>\n',
    ]
  })

  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
    'xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n' +
    urls.join('') +
    '</urlset>\n'
  return xmlResponse(body)
}
