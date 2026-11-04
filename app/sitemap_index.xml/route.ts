import { siteUrl } from '@/lib/seo'
import { xmlResponse } from '@/lib/sitemap-xml'

// Índice de sitemaps — é o endereço cadastrado no Search Console.
// Aponta para o sitemap geral (todas as páginas) e para o do Google Notícias.
export const dynamic = 'force-dynamic'

export function GET() {
  const sitemaps = [`${siteUrl}/sitemap.xml`, `${siteUrl}/news-sitemap.xml`]
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    sitemaps.map((loc) => `  <sitemap>\n    <loc>${loc}</loc>\n  </sitemap>\n`).join('') +
    '</sitemapindex>\n'
  return xmlResponse(body)
}
