const VARIABLES = [
  ['Temperatura', 'DHT11'],
  ['Humedad', 'DHT11'],
  ['CO₂ / calidad del aire', 'MQ-135'],
]

export default function Monitoreo() {
  return (
    <section id="monitoreo" className="bg-bg-soft py-20 md:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-naranja">Monitoreo ambiental IoT</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">
            Lecturas ambientales dentro del seguimiento
          </h2>
          <p className="mt-5 text-base leading-relaxed text-ink-muted">
            Dispositivos <strong className="font-semibold text-ink">ESP32</strong> con sensores{' '}
            <strong className="font-semibold text-ink">DHT11</strong> y{' '}
            <strong className="font-semibold text-ink">MQ-135</strong> envían temperatura, humedad y CO₂.
            El sistema guarda cada lectura y la muestra como último valor, resumen por hora y gráficos por variable.
          </p>

          <ul className="mt-6 flex flex-col gap-px overflow-hidden rounded-card border border-line bg-line" aria-label="Variables y sensores">
            {VARIABLES.map(([variable, sensor]) => (
              <li key={variable} className="flex items-center justify-between bg-white px-4 py-3 text-sm">
                <span className="text-ink">{variable}</span>
                <span className="font-mono text-xs text-ink-muted">{sensor}</span>
              </li>
            ))}
          </ul>

          <p className="mt-5 rounded-card border border-line bg-white px-4 py-3 text-sm leading-relaxed text-ink-muted">
            <span className="font-semibold text-ink">Alertas por umbrales:</span> el sistema avisa cuando la
            temperatura cae a 10&nbsp;°C o menos o sube a 35&nbsp;°C o más, o cuando la humedad alcanza el 85&nbsp;%.
          </p>
        </div>

        <figure className="overflow-hidden rounded-card border border-line bg-white">
          <img
            src="/monitoreo-ambiental.webp"
            alt="Vista del monitoreo ambiental IoT con lecturas y gráficos por variable"
            width={1200}
            height={750}
            loading="lazy"
            className="block w-full"
          />
          <figcaption className="border-t border-line px-5 py-3 text-xs text-ink-muted">
            Vista del módulo de monitoreo ambiental.
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
