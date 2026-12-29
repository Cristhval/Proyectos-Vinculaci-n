import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import type { FilaResumen } from './resumen'
import type { MetaVariable } from './variables'

interface Props {
  variables: MetaVariable[]
  filas: FilaResumen[]
  cargando: boolean
}

const dec = (v: number | null, decimales: number): string => (v == null ? '—' : v.toFixed(decimales))

/** Resumen por hora (últimas 24 h): promedio, mínimo y máximo de cada variable. */
export default function ResumenPorHora({ variables, filas, cargando }: Props) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-ink">
        Resumen por hora <span className="font-normal text-ink-muted">(últimas 24 h)</span>
      </h2>

      {cargando && filas.length === 0 ? (
        <div className="h-40 animate-pulse rounded-lg bg-bg-muted" />
      ) : filas.length === 0 ? (
        <p className="rounded-lg border border-line bg-white px-5 py-8 text-center text-sm text-ink-muted">
          Sin mediciones en las últimas 24 h.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-white" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-bg-soft">
                <th rowSpan={2} className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-ink">Hora</th>
                {variables.map((v) => (
                  <th key={v.clave} colSpan={3} className="border-l border-line px-4 py-2 text-center text-xs font-semibold text-ink">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.color }} aria-hidden="true" />
                      {v.etiqueta} <span className="font-normal text-ink-muted">({v.unidad})</span>
                    </span>
                  </th>
                ))}
              </tr>
              <tr className="border-b-2 border-line bg-bg-soft text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                {variables.map((v) => (
                  <th key={v.clave} colSpan={3} className="p-0">
                    <span className="grid grid-cols-3 border-l border-line">
                      <span className="px-3 py-1.5 text-right">Prom</span>
                      <span className="px-3 py-1.5 text-right">Mín</span>
                      <span className="px-3 py-1.5 text-right">Máx</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {filas.map((f, i) => (
                <tr key={f.horaInicio} className={i % 2 === 0 ? 'bg-white' : 'bg-bg-soft'}>
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium text-ink">
                    {format(parseISO(f.horaInicio), "d MMM HH:00", { locale: es })}
                  </td>
                  {variables.map((v) => {
                    const e = f.porVariable[v.clave]
                    return (
                      <td key={v.clave} colSpan={3} className="p-0">
                        <span className="grid grid-cols-3 border-l border-line tabular-nums">
                          <span className="px-3 py-2.5 text-right font-semibold text-ink">{dec(e.prom, v.decimales)}</span>
                          <span className="px-3 py-2.5 text-right text-ink-muted">{dec(e.min, v.decimales)}</span>
                          <span className="px-3 py-2.5 text-right text-ink-muted">{dec(e.max, v.decimales)}</span>
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
