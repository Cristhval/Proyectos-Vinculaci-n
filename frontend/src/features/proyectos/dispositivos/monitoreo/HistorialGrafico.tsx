import { useMemo } from 'react'
import type { ApexOptions } from 'apexcharts'
import { ChevronDown, Download } from 'lucide-react'
import { ApexChart } from '@/components/charts/ApexCharts'
import DropdownMenu from '@/components/ui/DropdownMenu'
import type { Medicion } from '@/types/iot'
import { RANGOS_ORDEN, ESTRATEGIAS_RANGO, type RangoId, type RangoPersonalizado } from './rango'
import { UMBRALES_VARIABLE, type MetaVariable } from './variables'
import type { TipoExportacion } from './csv'

interface Props {
  variables: MetaVariable[]
  mediciones: Medicion[]
  cargando: boolean
  error: string | null
  rango: RangoId
  personalizado: RangoPersonalizado
  onRango: (rango: RangoId) => void
  onPersonalizado: (valor: RangoPersonalizado) => void
  onReintentar: () => void
  exportando: boolean
  onExportar: (tipo: TipoExportacion) => void
}

/** Un gráfico de línea simple para una variable, con sus umbrales de referencia punteados. */
function GraficoVariable({ meta, mediciones }: { meta: MetaVariable; mediciones: Medicion[] }) {
  const puntos = useMemo(
    () =>
      mediciones
        .filter((m) => m[meta.clave] != null)
        .map((m) => [new Date(m.fecha_hora).getTime(), m[meta.clave] as number] as [number, number]),
    [mediciones, meta.clave],
  )

  const umbrales = UMBRALES_VARIABLE[meta.clave]

  // El eje Y se amplía para que las líneas de umbral siempre queden visibles.
  let yMin: number | undefined
  let yMax: number | undefined
  if (umbrales.length > 0) {
    const valores = puntos.map((p) => p[1])
    const lo = Math.min(...umbrales, ...(valores.length ? valores : umbrales))
    const hi = Math.max(...umbrales, ...(valores.length ? valores : umbrales))
    const margen = Math.max(1, (hi - lo) * 0.08)
    yMin = Math.floor(lo - margen)
    yMax = Math.ceil(hi + margen)
  }

  const options: ApexOptions = {
    chart: { fontFamily: 'inherit', toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: false } },
    colors: [meta.color],
    // Línea simple, sin curvas ni marcadores (gráficos sencillos).
    stroke: { curve: 'straight', width: 2 },
    markers: { size: 0, hover: { size: 4 } },
    grid: { borderColor: '#E2E8F0', strokeDashArray: 4, padding: { left: 8, right: 8 } },
    xaxis: {
      type: 'datetime',
      labels: { datetimeUTC: false, style: { fontSize: '11px', colors: '#64748B' } },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      min: yMin,
      max: yMax,
      labels: { style: { fontSize: '11px', colors: '#94A3B8' }, formatter: (v: number) => v.toFixed(meta.decimales) },
    },
    // Umbrales de referencia como líneas punteadas.
    annotations: {
      yaxis: umbrales.map((valor) => ({
        y: valor,
        borderColor: '#DC2626',
        strokeDashArray: 5,
        label: {
          text: `${valor} ${meta.unidad}`,
          position: 'left',
          textAnchor: 'start',
          borderColor: 'transparent',
          style: { color: '#B91C1C', background: '#FEE2E2', fontSize: '10px' },
        },
      })),
    },
    tooltip: {
      x: { format: 'dd MMM yyyy HH:mm' },
      y: { formatter: (v: number) => `${v.toFixed(meta.decimales)} ${meta.unidad}` },
    },
    dataLabels: { enabled: false },
    legend: { show: false },
  }

  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <div className="mb-1 flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
        <h3 className="text-[13px] font-semibold text-ink">{meta.etiqueta} <span className="font-normal text-ink-muted">({meta.unidad})</span></h3>
      </div>
      {puntos.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-ink-muted">Sin datos de {meta.etiqueta.toLowerCase()} en este rango.</p>
      ) : (
        <ApexChart options={options} series={[{ name: meta.etiqueta, data: puntos }]} type="line" height={240} />
      )}
    </div>
  )
}

/** Historial: selector de rango (Strategy), exportación CSV y un gráfico de línea por variable. */
export default function HistorialGrafico({
  variables, mediciones, cargando, error, rango, personalizado, onRango, onPersonalizado, onReintentar, exportando, onExportar,
}: Props) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">Historial</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Rango de tiempo">
            {RANGOS_ORDEN.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={rango === id}
                onClick={() => onRango(id)}
                className={`rounded-btn border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  rango === id ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink-muted hover:bg-bg-soft'
                }`}
              >
                {ESTRATEGIAS_RANGO[id].etiqueta}
              </button>
            ))}
          </div>
          <DropdownMenu
            trigger={
              <span className="inline-flex items-center gap-1.5 rounded-btn border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-bg-soft">
                <Download size={14} /> {exportando ? 'Exportando…' : 'Exportar CSV'} <ChevronDown size={13} />
              </span>
            }
            items={[
              { key: 'resumen', label: 'Resumen por hora', icon: <Download size={14} />, onClick: () => onExportar('resumen'), disabled: exportando || mediciones.length === 0 },
              { key: 'todas', label: 'Todas las mediciones', icon: <Download size={14} />, onClick: () => onExportar('todas'), disabled: exportando || mediciones.length === 0 },
            ]}
          />
        </div>
      </div>

      {rango === 'personalizado' && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-bg-soft px-4 py-3">
          <label className="text-[12px] font-medium text-ink-muted">
            Desde
            <input
              type="date"
              value={personalizado.desde ?? ''}
              max={personalizado.hasta || undefined}
              onChange={(e) => onPersonalizado({ ...personalizado, desde: e.target.value })}
              className="mt-1 block rounded-btn border border-line bg-white px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            />
          </label>
          <label className="text-[12px] font-medium text-ink-muted">
            Hasta
            <input
              type="date"
              value={personalizado.hasta ?? ''}
              min={personalizado.desde || undefined}
              onChange={(e) => onPersonalizado({ ...personalizado, hasta: e.target.value })}
              className="mt-1 block rounded-btn border border-line bg-white px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            />
          </label>
        </div>
      )}

      {error ? (
        <div className="rounded-lg border border-line bg-white px-5 py-10 text-center">
          <p className="text-[13px] text-status-error">{error}</p>
          <button type="button" onClick={onReintentar} className="mt-3 text-[13px] font-medium text-ink underline underline-offset-2 hover:text-ink-muted">
            Reintentar
          </button>
        </div>
      ) : cargando && mediciones.length === 0 ? (
        <div className="grid gap-4">
          {variables.map((v) => <div key={v.clave} className="h-[288px] animate-pulse rounded-lg bg-bg-muted" />)}
        </div>
      ) : (
        <div className="grid gap-4">
          {variables.map((meta) => <GraficoVariable key={meta.clave} meta={meta} mediciones={mediciones} />)}
        </div>
      )}
    </section>
  )
}
