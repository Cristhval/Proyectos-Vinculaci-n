import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

export default function Hero() {
  const [isHovered, setIsHovered] = useState(false)

  return (
    <section id="inicio" className="relative overflow-hidden pt-28 pb-12 bg-bg-soft">
      {/* Ilustración: comunidad, conocimiento y proyectos conectados. "multiply" funde el fondo blanco con el de la página. */}
      {/* Solo se ve desde lg: con <source media> los móviles no la descargan (un <img> oculto con
          CSS se descarga igual). AVIF pesa ~40 % menos que WebP; WebP queda de respaldo. */}
      <picture>
        <source media="(min-width: 1024px)" type="image/avif" srcSet="/hero-vinculacion.avif" />
        <source media="(min-width: 1024px)" type="image/webp" srcSet="/hero-vinculacion.webp" />
        <img
          src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
          alt=""
          aria-hidden="true"
          width={1200}
          height={1080}
          decoding="async"
          className="pointer-events-none absolute -right-16 top-20 hidden w-[560px] select-none mix-blend-multiply [mask-image:linear-gradient(to_right,transparent,black_18%)] lg:block xl:right-4 xl:w-[560px]"
        />
      </picture>
      <div className="relative mx-auto max-w-6xl px-6 w-full">
        <div className="max-w-3xl mb-20 md:mb-24">
          <div
            className="group"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <h1 className="text-[3.25rem] font-extrabold leading-[0.95] tracking-[-0.045em] text-ink sm:text-7xl md:text-8xl">
              <span className="block">
                {"Vinculación".split("").map((char, index) => (
                  <span
                    key={index}
                    className="inline-block transition-all duration-500 ease-out group-hover:-translate-y-px"
                    style={{ transitionDelay: `${index * 25}ms` }}
                  >
                    {char}
                  </span>
                ))}
              </span>
              {/* Cada palabra va junta: en móvil el título se corta entre palabras, nunca dentro de una. */}
              <span className="block text-naranja">
                {"con la sociedad.".split(" ").map((palabra, p, todas) => (
                  <span key={p} className="inline-block whitespace-nowrap">
                    {palabra.split("").map((char, c) => {
                      const index = todas.slice(0, p).join(" ").length + (p > 0 ? 1 : 0) + c
                      return (
                        <span
                          key={c}
                          className="inline-block"
                          style={{
                            transition: 'transform 0.4s ease',
                            transitionDelay: `${index * 25}ms`,
                            animation: isHovered ? `bounce-single 0.9s ease-out ${index * 60}ms` : 'none',
                          }}
                        >
                          {char}
                        </span>
                      )
                    })}
                    {p < todas.length - 1 && <span className="inline-block">{" "}</span>}
                  </span>
                ))}
              </span>
            </h1>
          </div>

          <p className="mt-7 text-lg leading-relaxed text-ink-muted max-w-xl">
            La Universidad Nacional de Loja impulsa proyectos, convenios y acciones académicas
            que fortalecen el desarrollo social mediante innovación e investigación.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-start gap-4">
            <a
              href="#modulos"
              className="group inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-ink text-white rounded-btn neu-btn-dark"
            >
              Explorar proyectos
              <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
            <Link
              to="/login"
              className="group inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-bg-soft text-ink rounded-btn neu-btn"
            >
              Acceder al sistema
              <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
