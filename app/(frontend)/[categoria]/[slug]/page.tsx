import { notFound, permanentRedirect } from 'next/navigation'
import { getPostBySlug, getAllPublishedPosts, getRelatedPosts } from '@/lib/payload-api'
import { articleJsonLd, breadcrumbJsonLd, buildArticleMetadata, faqJsonLd, siteUrl, serializeJsonLd } from '@/lib/seo'
import { getPostCoverImage, getPostSquareCover, getPostMediumCover, getAuthorAvatar } from '@/lib/lexical'
import { extractFaq } from '@/lib/faq'
import { normalizeSources } from '@/lib/sources'
import ArticleLayout, { type RelatedItem } from '@/components/ArticleLayout'
import ArticleBody from '@/components/ArticleBody'
import ViewTracker from '@/components/ViewTracker'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ categoria: string; slug: string }>
}

export async function generateStaticParams() {
  try {
    const result = await getAllPublishedPosts()
    if (!result) return []
    return result.docs.map((p: any) => ({
      categoria: typeof p.category === 'object' ? p.category.slug : '',
      slug: p.slug,
    }))
  } catch {
    return []
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  try {
    const post = await getPostBySlug(slug, 1)
    if (!post) return {}
    const cat = typeof post.category === 'object' ? post.category : null
    const author = typeof post.author === 'object' ? post.author : null
    const tags = Array.isArray(post.tags)
      ? post.tags.filter((t: any) => typeof t === 'object').map((t: any) => t.name)
      : []
    return buildArticleMetadata({
      title: post.title,
      metaTitle: post.seo?.metaTitle,
      description: post.seo?.metaDesc,
      excerpt: post.excerpt,
      url: cat ? `/${cat.slug}/${post.slug}` : `/${slug}`,
      image: getPostCoverImage(post),
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      authorName: author?.name,
      section: cat?.name,
      tags,
    })
  } catch {
    return {}
  }
}

function slugToName(slug: string) {
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatDate(date?: string | null) {
  if (!date) return ''
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(date))
}

export default async function ArticlePage({ params }: Props) {
  const { categoria, slug } = await params

  // strict: API fora → erro 5xx (o Google tenta de novo), nunca um 404 falso.
  const post = await getPostBySlug(slug, 2, { strict: true })
  if (!post) notFound()

  // Notícia existe, mas em outra categoria (ex.: categoria trocada no CMS):
  // redireciona 308 para a URL canônica em vez de duplicar ou dar 404.
  const postCat = typeof post.category === 'object' ? post.category : null
  if (postCat && postCat.slug !== categoria) {
    permanentRedirect(`/${postCat.slug}/${encodeURIComponent(post.slug)}`)
  }

  let relatedDocs: any[] = []
  if (postCat) {
    const relResult = await getRelatedPosts(postCat.slug, post.id, 3)
    relatedDocs = relResult?.docs || []
  }

  const cat = postCat || { name: slugToName(categoria), slug: categoria }
  const author = typeof post.author === 'object' ? post.author : null
  const tags = Array.isArray(post.tags)
    ? post.tags.filter((t: any) => typeof t === 'object').map((t: any) => `#${t.name}`)
    : []
  const coverImage = getPostCoverImage(post)
  const avatarUrl = getAuthorAvatar(author)
  const articleUrl = `/${cat.slug}/${post.slug}`
  const fullUrl = `${siteUrl}${articleUrl}`

  // NewsArticle: headline = <h1> visível, imagens nas proporções disponíveis (16:9 / 1:1),
  // datas com fuso e autoria como Person (cai para Organization se não houver autor real).
  const jsonLd = articleJsonLd({
    title: post.title,
    description: post.seo?.metaDesc || post.excerpt,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
    authors: [{ name: author?.name, role: author?.role }],
    images: [coverImage, getPostMediumCover(post), getPostSquareCover(post)],
    url: fullUrl,
    section: cat.name,
    tags,
  })

  const breadcrumb = breadcrumbJsonLd([
    { name: 'Início', url: siteUrl },
    { name: cat.name, url: `${siteUrl}/${cat.slug}` },
    { name: post.title, url: fullUrl },
  ])

  const faq = extractFaq(post)

  const related: RelatedItem[] = relatedDocs.map((rel: any) => {
    const rc = typeof rel.category === 'object' ? rel.category : { name: '', slug: '' }
    return { id: rel.id, label: rc.name, title: rel.title, href: `/${rc.slug}/${rel.slug}`, img: getPostSquareCover(rel) }
  })

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }} />
      {faq.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd(faq)) }} />
      )}

      <ViewTracker postId={post.id} />

      <ArticleLayout
        postId={post.id}
        label={cat.name}
        title={post.title}
        cover={coverImage}
        coverVideo={post.youtubeId}
        authorName={author?.name ?? 'Redação Legal Drive'}
        authorRole={author?.role ?? 'Especialistas em Trânsito'}
        avatar={avatarUrl}
        dateStr={formatDate(post.publishedAt)}
        readingTime={post.readingTime ?? 5}
        tags={tags.length > 0 ? tags : ['#LegalDrive']}
        related={related}
        whatsapp={process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL || '/contato'}
        shareUrl={articleUrl}
        shareTitle={post.title}
        sources={normalizeSources(post.sources, post.externalLink)}
      >
        <ArticleBody post={post} />
      </ArticleLayout>
    </>
  )
}
