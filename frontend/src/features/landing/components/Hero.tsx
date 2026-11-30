import { Link } from 'react-router-dom'

export default function Hero() {
  return (
    <section id="inicio" className="relative overflow-hidden bg-bg-soft pt-28 pb-16 md:pb-24">
      {/* Ilustración institucional. Solo se descarga y se muestra desde lg: con <source media>. */}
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
          className="pointer-events-none absolute -right-20 top-16 hidden w-[560px] select-none mix-blend-multiply [mask-image:linear-gradient(to_right,transparent,black_20%)] lg:block xl:right-0"
        />
      </picture>

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center">
        <div className="landing-rise max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-naranja">
            Universidad Nacional de Loja
          </p>

          <h1 className="mt-4 text-[3.25rem] font-extrabold leading-[0.95] tracking-[-0.045em] text-ink sm:text-7xl md:text-8xl">
            <span className="block">Vinculación</span>
            <span className="block text-naranja">con la sociedad.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">
            Plataforma institucional donde docentes, estudiantes, coordinación y directivos
            formulan, revisan y ejecutan los proyectos de vinculación de la UNL, con seguimiento,
            evidencias y reportes en un mismo lugar.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-btn bg-naranja px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-naranja-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-naranja/40"
            >
              Acceder al sistema
            </Link>
            <Link
              to="/registro"
              className="inline-flex items-center justify-center rounded-btn border border-line-strong bg-white px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20"
            >
              Solicitar acceso
            </Link>
          </div>

          <p className="mt-6 text-sm text-ink-light">
            Acceso con el correo institucional <span className="font-medium text-ink-muted">@unl.edu.ec</span>.
          </p>
        </div>
      </div>
    </section>
  )
}
