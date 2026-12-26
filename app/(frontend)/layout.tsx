import Header from '@/components/Header'
import Footer from '@/components/Footer'
import ChannelPopup from '@/components/ChannelPopup'
import ScrollProgress from '@/components/ScrollProgress'
import ScrollReveal from '@/components/ScrollReveal'
import SiteAuthProvider from '@/components/SiteAuthProvider'
import type React from 'react'

// Refaz as páginas estáticas ao menos 1x por dia (o ano do rodapé vira sozinho).
export const revalidate = 86400

export default function FrontendLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteAuthProvider>
      <ScrollProgress />
      <Header />
      {children}
      <Footer />
      <ChannelPopup />
      <ScrollReveal />
    </SiteAuthProvider>
  )
}
