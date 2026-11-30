import { useEffect, useState } from 'react'
import { MarcaUNL } from '@/components/marca/Marca'
import { Link } from 'react-router-dom'
import { clsx } from 'clsx'

const NAV_LINKS = [
  { label: 'Módulos', href: '#modulos' },
  { label: 'Proceso', href: '#proceso' },
  { label: 'Para quién', href: '#roles' },
  { label: 'Preguntas', href: '#preguntas' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [activeHash, setActiveHash] = useState('')

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const sections = NAV_LINKS.map((l) => document.querySelector(l.href)).filter(Boolean) as Element[]
    if (sections.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        const id = visible?.target.getAttribute('id')
        if (id) setActiveHash(`#${id}`)
      },
      { threshold: [0.2, 0.5], rootMargin: '-64px 0px -45% 0px' },
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [])

  return (
    <header
      className={clsx(
        'fixed inset-x-0 top-0 z-50 border-b bg-bg-soft/95 backdrop-blur transition-colors',
        scrolled ? 'border-line' : 'border-transparent',
      )}
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3" aria-label="Inicio — Vinculación UNL">
            <MarcaUNL />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Secciones">
            {NAV_LINKS.map((link) => {
              const isActive = activeHash === link.href
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className={clsx(
                    'relative rounded-btn px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-naranja/40',
                    isActive ? 'text-ink' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {link.label}
                  <span
                    className={clsx(
                      'absolute inset-x-3 bottom-1 h-0.5 origin-left rounded-full bg-naranja transition-transform',
                      isActive ? 'scale-x-100' : 'scale-x-0',
                    )}
                    aria-hidden="true"
                  />
                </a>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/registro"
              className="hidden rounded-btn border border-line-strong bg-white px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 sm:inline-flex"
            >
              Solicitar acceso
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center rounded-btn bg-naranja px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-naranja-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-naranja/40"
            >
              Acceder
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}
