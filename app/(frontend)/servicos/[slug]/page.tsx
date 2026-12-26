import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { breadcrumbJsonLd, buildMetadata, serializeJsonLd, serviceJsonLd, siteUrl } from '@/lib/seo'
import { getPostsByCategory } from '@/lib/payload-api'
import { SERVICES, getService, servicePath } from '@/lib/services'

export const revalidate = 300
export const dynamicParams = false

interface Props {
  params: Promise<{ slug: string }>
}

export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: s.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = getService((await params).slug)
  if (!service) return {}
  return buildMetadata({ title: service.title, description: service.description, slug: servicePath(service.slug).slice(1) })
}

export default async function ServicePage({ params }: Props) {
  const service = getService((await params).slug)
  if (!service) notFound()

  const news: any[] = (await getPostsByCategory(service.category, 3).catch(() => null))?.docs || []
  const url = `${siteUrl}${servicePath(service.slug)}`

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(serviceJsonLd(service)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd([{ name: 'Início', url: siteUrl }, { name: service.name, url }])),
        }}
      />

      <section className="bg-[var(--primary-container)] border-b border-[var(--outline-variant)]">
        <div className="max-w-content mx-auto px-4 md:px-16 py-16 md:py-20">
          <span className="font-mono text-xs tracking-widest uppercase text-[var(--secondary)] block mb-4">Serviços</span>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-[var(--on-surface)] mb-5 leading-tight max-w-3xl">
            {service.title}
          </h1>
          <p className="text-[var(--on-surface-variant)] text-lg leading-relaxed max-w-2xl mb-8">{service.intro}</p>
          <Link
            href="/contato#contato"
            className="inline-flex items-center bg-[var(--secondary)] text-[var(--on-secondary)] font-mono text-xs font-bold tracking-widest uppercase px-8 py-4 rounded hover:brightness-110 transition-all"
          >
            Falar com a equipe
          </Link>
        </div>
      </section>

      <section className="max-w-content mx-auto px-4 md:px-16 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--on-surface)] mb-6">{service.whenTitle}</h2>
          <ul className="space-y-4">
            {service.when.map((item) => (
              <li key={item} className="flex gap-3 text-[var(--on-surface-variant)] leading-relaxed">
                <span aria-hidden className="mt-2.5 w-2 h-2 rounded-full bg-[var(--secondary)] flex-none" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--on-surface)] mb-6">Como funciona</h2>
          <ol className="space-y-4">
            {service.how.map((item, i) => (
              <li key={item} className="flex gap-4 text-[var(--on-surface-variant)] leading-relaxed">
                <span aria-hidden className="font-display text-xl font-bold text-[var(--secondary)] w-6 flex-none">{i + 1}</span>
                {item}
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-[var(--on-surface-variant)]">
            Conteúdo informativo. Cada caso depende de análise própria, e não há garantia de resultado.
          </p>
        </div>
      </section>

      {news.length > 0 && (
        <section className="bg-[var(--surface-container-low)] border-t border-[var(--outline-variant)]">
          <div className="max-w-content mx-auto px-4 md:px-16 py-16">
            <h2 className="font-display text-2xl font-bold text-[var(--on-surface)] mb-6">Notícias sobre o tema</h2>
            <ul className="divide-y divide-[var(--outline-variant)]">
              {news.map((post) => (
                <li key={post.id}>
                  <Link
                    href={`/${post.category?.slug || service.category}/${post.slug}`}
                    className="block py-4 font-display text-lg font-semibold text-[var(--on-surface)] hover:text-[var(--secondary)] transition-colors"
                  >
                    {post.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </main>
  )
}
