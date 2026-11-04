import { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/seo'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/_next/', '/admin', '/admin-login', '/busca'],
    },
    // Índice (o cadastrado no Search Console) + os dois sitemaps que ele lista.
    sitemap: [
      `${siteUrl}/sitemap_index.xml`,
      `${siteUrl}/sitemap.xml`,
      `${siteUrl}/news-sitemap.xml`,
    ],
  }
}
