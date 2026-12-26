import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
  },
  async redirects() {
    // Compatibilidade: o painel antigo /cms agora é /admin.
    return [
      { source: '/cms', destination: '/admin', permanent: false },
      { source: '/cms/:path*', destination: '/admin/:path*', permanent: false },
      // Endereços de serviço citados na auditoria de 22/12/2026.
      { source: '/cnh-suspensa-cassada', destination: '/servicos/defesa-de-cnh', permanent: true },
      { source: '/multas-recursos', destination: '/servicos/recurso-de-multas', permanent: true },
      { source: '/lei-seca', destination: '/servicos/bafometro', permanent: true },
      { source: '/radar-free-flow', destination: '/radar', permanent: true },
      { source: '/direitos-motorista', destination: '/direitos-do-motorista', permanent: true },
      { source: '/mobilidade-urbana', destination: '/mobilidade-eletrica', permanent: true },
      { source: '/cms-login', destination: '/admin-login', permanent: false },
    ]
  },
}

export default nextConfig
