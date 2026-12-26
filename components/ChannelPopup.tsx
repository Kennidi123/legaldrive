'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { CHANNEL } from '@/lib/channel'

const STORAGE_KEY = 'channel-popup'
const DELAY_MS = 8000

function alreadyDone(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null
  } catch {
    return true // navegador sem armazenamento: melhor não mostrar do que repetir a cada página
  }
}

/**
 * Convite para o canal (lib/channel.ts). Aparece uma vez, alguns segundos depois de a pessoa chegar;
 * quem fecha ou segue o canal não vê de novo. Sem link em lib/channel.ts, não aparece.
 * No celular é um cartão no rodapé que não cobre o texto (o Google penaliza pop-up que esconde a página).
 */
export default function ChannelPopup() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const hidden = !CHANNEL.url || pathname.startsWith('/previa')

  useEffect(() => {
    if (hidden || alreadyDone()) return
    let timer: ReturnType<typeof setTimeout>
    const tryOpen = () => {
      if (alreadyDone()) return
      // Não interrompe quem está digitando nem quem está com outra janela aberta.
      const busy = document.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')
      if (busy) timer = setTimeout(tryOpen, 3000)
      else setOpen(true)
    }
    timer = setTimeout(tryOpen, DELAY_MS)
    return () => clearTimeout(timer)
  }, [hidden])

  const finish = useCallback((reason: 'fechou' | 'seguiu') => {
    try {
      localStorage.setItem(STORAGE_KEY, reason)
    } catch {}
    setOpen(false)
  }, [])

  useEffect(() => {
    if (!open) return
    box.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish('fechou')
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, finish])

  if (hidden || !open) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-[250] p-3 sm:inset-0 sm:flex sm:items-center sm:justify-center sm:p-4 sm:bg-black/50">
      <div className="hidden sm:block absolute inset-0" aria-hidden="true" onClick={() => finish('fechou')} />
      <div
        ref={box}
        role="dialog"
        aria-labelledby="channel-popup-title"
        aria-describedby="channel-popup-text"
        tabIndex={-1}
        className="relative w-full sm:max-w-md rounded-2xl px-6 pt-7 pb-6 sm:px-10 sm:pt-12 sm:pb-10 text-center outline-none"
        style={{ background: '#ffffff', color: '#33415c', boxShadow: '0 20px 60px -12px rgba(0,0,0,0.45)' }}
      >
        <button
          type="button"
          onClick={() => finish('fechou')}
          aria-label="Fechar"
          className="absolute top-2 right-2 w-11 h-11 flex items-center justify-center rounded-full hover:bg-black/5 transition-colors"
        >
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h2 id="channel-popup-title" className="font-display text-2xl sm:text-3xl font-bold leading-tight px-6" style={{ color: '#0a192f' }}>
          {CHANNEL.name}
        </h2>
        <p className="mt-1 font-semibold" style={{ color: '#b45f00' }}>{CHANNEL.platform}</p>
        <p id="channel-popup-text" className="mt-3 sm:mt-5 leading-relaxed">{CHANNEL.text}</p>
        <a
          href={CHANNEL.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => finish('seguiu')}
          className="inline-flex items-center justify-center mt-5 sm:mt-7 px-8 min-h-12 rounded-full font-bold hover:brightness-110 transition-all"
          style={{ background: '#0a192f', color: '#ffffff' }}
        >
          Seguir canal
        </a>
      </div>
    </div>
  )
}
