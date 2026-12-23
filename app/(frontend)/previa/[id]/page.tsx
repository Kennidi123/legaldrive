import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { getPreviewPost } from '@/lib/payload-api'
import { getPostCoverImage, getAuthorAvatar } from '@/lib/lexical'
import { normalizeSources } from '@/lib/sources'
import ArticleLayout from '@/components/ArticleLayout'
import ArticleBody from '@/components/ArticleBody'

export const dynamic = 'force-dynamic'

// Fora do Google, e sem mandar o endereço (que leva o código) aos sites linkados no texto.
export const metadata: Metadata = {
  title: 'Prévia da notícia',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
}

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ t?: string | string[] }>
}

/** Rascunho como vai ficar no site. Abre só com o código do link enviado para a revisão. */
export default async function PreviewPage({ params, searchParams }: Props) {
  const { id } = await params
  const { t } = await searchParams
  const post = typeof t === 'string' ? await getPreviewPost(id, t) : null
  if (!post) notFound()

  const cat = typeof post.category === 'object' ? post.category : null
  const url = `/${cat?.slug ?? 'noticias'}/${post.slug}`
  const published = post.status === 'published'
  if (cat && published && post.publishedAt && new Date(post.publishedAt) <= new Date()) redirect(url)

  const author = typeof post.author === 'object' ? post.author : null
  const tags = Array.isArray(post.tags)
    ? post.tags.filter((tag: any) => typeof tag === 'object').map((tag: any) => `#${tag.name}`)
    : []

  return (
    <>
      <div role="status" className="bg-[var(--secondary)] px-4 py-3 text-center font-sans text-sm font-semibold text-white">
        {published ? 'Prévia: notícia agendada, ainda não está no ar.' : 'Prévia: rascunho em revisão, ainda não publicado.'}
      </div>
      <ArticleLayout
        label={cat?.name ?? ''}
        title={post.title}
        cover={getPostCoverImage(post)}
        coverVideo={post.youtubeId}
        authorName={author?.name ?? 'Redação Legal Drive'}
        authorRole={author?.role ?? 'Especialistas em Trânsito'}
        avatar={getAuthorAvatar(author)}
        dateStr={published ? 'Agendada' : 'Data da publicação'}
        readingTime={post.readingTime ?? 5}
        tags={tags.length > 0 ? tags : ['#LegalDrive']}
        related={[]}
        whatsapp={process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL || '/contato'}
        shareUrl={url}
        shareTitle={post.title}
        sources={normalizeSources(post.sources, post.externalLink)}
      >
        <ArticleBody post={post} />
      </ArticleLayout>
    </>
  )
}
