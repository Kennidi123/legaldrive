import Link from 'next/link'
import CoverImage from '@/components/CoverImage'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCategories, getCategoryBySlug, getPostsByCategory, getLatestPosts } from '@/lib/payload-api'
import { getPostCoverImage, getPostMediumCover, getPostSquareCover } from '@/lib/lexical'
import { buildMetadata, collectionPageJsonLd, siteUrl, serializeJsonLd } from '@/lib/seo'
import ArticleSidebar, { type RelatedItem } from '@/components/ArticleSidebar'
import TrafficLawsSection from '@/components/TrafficLawsSection'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ categoria: string }>
}

export async function generateStaticParams() {
  try {
    const result = await getCategories()
    return (result?.docs || []).map((c: any) => ({ categoria: c.slug }))
  } catch {
    return []
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { categoria } = await params
  try {
    const cat = await getCategoryBySlug(categoria)
    if (!cat) return {}
    return buildMetadata({
      title: `${cat.name} — Notícias e Análises`,
      description: cat.description || `Análises e notícias sobre ${cat.name} no Brasil.`,
      slug: categoria,
    })
  } catch {
    return {}
  }
}

type Story = {
  id: string | number
  title: string
  href: string
  excerpt: string
  coverImage: string | null
  medium?: string | null
  category: string
  featureLevel: string
}

function normalize(doc: any, fallbackCat: string, slug: string): Story {
  const cat = typeof doc.category === 'object' && doc.category ? doc.category : null
  const catSlug = cat?.slug || slug
  return {
    id: doc.id,
    title: doc.title,
    href: `/${catSlug}/${doc.slug}`,
    excerpt: doc.excerpt || '',
    coverImage: getPostCoverImage(doc),
    medium: getPostMediumCover(doc),
    category: cat?.name || fallbackCat,
    featureLevel: doc.featureLevel || (doc.featured ? 'destaque' : 'normal'),
  }
}

export default async function CategoryPage({ params }: Props) {
  const { categoria } = await params

  // Só existe página para categorias cadastradas no CMS. Qualquer outro endereço
  // (ex.: /sitemap_index.xml, /wp-admin, links quebrados) responde 404 de verdade —
  // antes ele virava uma "categoria" com matérias de exemplo e status 200 (soft 404).
  // strict: se a API estiver fora, lança erro (5xx) em vez de 404, para o Google
  // tentar de novo depois em vez de desindexar a página.
  const category = await getCategoryBySlug(categoria, { strict: true })
  if (!category) notFound()

  const [postsResult, latestResult] = await Promise.all([
    getPostsByCategory(categoria, 30),
    getLatestPosts(8),
  ])

  const real = (postsResult?.docs || []).map((d: any) => normalize(d, category.name, categoria))
  const list = real
  // Hero (Destaque) = só posts marcados como Destaque/Principal (o mais recente).
  // Posts "normais" NÃO são promovidos ao topo — vão para a lista "Mais Notícias".
  const featured = list.find((p) => p.featureLevel === 'principal' || p.featureLevel === 'destaque') ?? null
  const cards = featured ? list.filter((p) => p.id !== featured.id) : list

  // Artigos relacionados (sidebar): recentes de qualquer categoria, fora os já exibidos aqui
  const relatedReal: RelatedItem[] = (latestResult?.docs || [])
    .map((d: any) => {
      const c = typeof d.category === 'object' && d.category ? d.category : { name: category.name, slug: categoria }
      return { id: d.id, label: c.name, title: d.title, href: `/${c.slug}/${d.slug}`, img: getPostSquareCover(d) }
    })
    .filter((r: RelatedItem) => r.id !== featured?.id && !cards.some((c) => c.id === r.id))
    .slice(0, 3)
  const related = relatedReal

  // Página de listagem NÃO é matéria: CollectionPage (nunca NewsArticle).
  const collectionLd = collectionPageJsonLd({
    name: category.name,
    description: (category as { description?: string | null }).description,
    url: `${siteUrl}/${categoria}`,
    items: real.map((p) => ({ title: p.title, url: p.href })),
  })

  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL || '/contato'

  return (
    <main className="bg-[var(--primary-container)] text-[var(--on-surface)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionLd) }} />
      <div className="max-w-content mx-auto px-4 md:px-16 pt-6 pb-12 md:pb-16">
        {/* Título acessível (não exibido) — a página começa pelo destaque */}
        <h1 className="sr-only">{category.name}</h1>

        {/* Seção exclusiva de Leis de Trânsito (apenas na Legislação) */}
        {categoria === 'leis-de-transito' && <TrafficLawsSection />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
          {/* ===== Coluna principal: destaque + demais notícias ===== */}
          <div className="lg:col-span-8 space-y-14">
            {featured ? (
              <article className="group">
                <Link href={featured.href} className="block relative aspect-video overflow-hidden rounded-xl mb-6 border border-[var(--on-primary-fixed-variant)] bg-[var(--tertiary-container)]">
                  {featured.coverImage ? (
                    <CoverImage src={featured.coverImage} alt={featured.title} priority sizes="(max-width:1024px) 100vw, 66vw" className="transition-transform duration-700 group-hover:scale-105" />
                  ) : null}
                </Link>
                <div className="flex items-center gap-2 mb-2">
                  <span className="bg-[var(--secondary)] text-[var(--on-secondary)] px-2.5 py-0.5 rounded-md font-mono text-[10px] tracking-widest uppercase">Destaque</span>
                  <span className="text-[var(--secondary)] font-mono text-[11px] uppercase tracking-widest">{featured.category}</span>
                </div>
                <Link href={featured.href}>
                  <h2 className="font-display text-2xl md:text-4xl font-bold leading-tight group-hover:text-[var(--secondary)] transition-colors">
                    {featured.title}
                  </h2>
                </Link>
                <p className="text-[var(--primary)] text-lg leading-relaxed mt-4">{featured.excerpt}</p>
              </article>
            ) : cards.length === 0 ? (
              <div className="text-center py-24">
                <p className="font-mono text-xs tracking-widest uppercase text-[var(--outline)]">
                  Nenhum artigo publicado nesta categoria
                </p>
              </div>
            ) : null}

            {/* Demais notícias (abaixo do destaque) */}
            {cards.length > 0 && (
              <section>
                <div className="flex items-center gap-3 mb-8 border-l-4 border-[var(--secondary)] pl-4">
                  <h2 className="font-display text-2xl font-bold">Mais Notícias</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter gap-y-10">
                  {cards.map((c) => (
                    <Link key={c.id} href={c.href} className="group block">
                      <div className="relative aspect-video rounded-xl overflow-hidden mb-4 border border-[var(--on-primary-fixed-variant)] bg-[var(--tertiary-container)]">
                        {c.medium || c.coverImage ? (
                          <CoverImage src={(c.medium || c.coverImage) as string} alt={c.title} sizes="(max-width:768px) 100vw, 33vw" className="transition-transform duration-500 group-hover:scale-105" />
                        ) : null}
                      </div>
                      <span className="text-[var(--secondary)] font-mono text-[11px] uppercase tracking-widest mb-1 block">{c.category}</span>
                      <h3 className="font-display text-xl font-semibold text-[var(--on-surface)] leading-snug group-hover:text-[var(--secondary)] transition-colors line-clamp-2">
                        {c.title}
                      </h3>
                      {c.excerpt && <p className="text-[var(--on-surface-variant)] text-sm mt-2 line-clamp-2 leading-relaxed">{c.excerpt}</p>}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* ===== Sidebar: relacionados + CTA + newsletter ===== */}
          <ArticleSidebar related={related} whatsapp={whatsapp} />
        </div>
      </div>
    </main>
  )
}
