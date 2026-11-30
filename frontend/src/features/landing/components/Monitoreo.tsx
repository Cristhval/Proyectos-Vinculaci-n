export default function Monitoreo() {
  return (
    <section id="monitoreo" className="bg-bg-soft py-20 md:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-naranja">Monitoreo ambiental IoT</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">Lecturas ambientales dentro del seguimiento</h2>
          <p className="mt-5 text-base leading-relaxed text-ink-muted">Los dispositivos registran temperatura, humedad y CO₂. El equipo puede consultar el último valor, resúmenes por hora y gráficos por variable desde el proyecto.</p>
        </div>
        <figure className="overflow-hidden rounded-card border border-line bg-white shadow-card">
          <img src="/monitoreo-ambiental.webp" alt="Vista del monitoreo ambiental IoT con lecturas y gráficos" width={1200} height={750} loading="lazy" className="block w-full" />
          <figcaption className="border-t border-line px-5 py-3 text-xs text-ink-muted">Vista del módulo de monitoreo ambiental.</figcaption>
        </figure>
      </div>
    </section>
  )
}
