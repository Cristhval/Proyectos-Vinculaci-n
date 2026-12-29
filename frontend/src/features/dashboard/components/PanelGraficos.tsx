import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { ApexOptions } from 'apexcharts'
import { ApexChart } from '@/components/charts/ApexCharts'

/* ── Piezas visuales del panel de administración ──
   Tarjeta con título y acción a la derecha, y tres gráficos con los colores del sistema
   (azul marino + naranja). Solo presentan datos que la página ya obtuvo. */

export const COLOR = {
  marino: '#14213A',
  marino2: '#2E4A72',
  marinoSuave: '#8BA3C7',
  naranja: '#E85A3C',
  naranjaSuave: '#F4A28C',
  rejilla: '#EEF1F5',
  textoEje: '#94A3B8',
}

/** Tarjeta del panel (patrón Composite: título + acción + contenido libre). */
export function TarjetaPanel({ titulo, subtitulo, accion, enlace, textoEnlace = 'Ver todo', children, className = '' }: {
  titulo: string
  subtitulo?: string
  accion?: ReactNode
  enlace?: string
  textoEnlace?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`flex flex-col rounded-card border border-[#EDF0F5] bg-white shadow-[0_1px_3px_rgba(20,33,58,0.06)] ${className}`}>
      <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">{titulo}</h2>
          {subtitulo && <p className="mt-0.5 text-xs text-ink-muted">{subtitulo}</p>}
        </div>
        {accion}
        {!accion && enlace && (
          <Link to={enlace} className="shrink-0 text-xs font-medium text-ink-muted transition-colors hover:text-naranja">
            {textoEnlace}
          </Link>
        )}
      </header>
      <div className="flex-1">{children}</div>
    </section>
  )
}

/** Selector segmentado rectangular (p. ej. 6 meses / 12 meses). */
export function Segmentos<T extends string | number>({ opciones, valor, onCambio }: {
  opciones: { valor: T; texto: string }[]
  valor: T
  onCambio: (v: T) => void
}) {
  return (
    <div className="inline-flex shrink-0 border border-line bg-white p-0.5" role="group">
      {opciones.map((o) => (
        <button
          key={String(o.valor)}
          type="button"
          onClick={() => onCambio(o.valor)}
          aria-pressed={o.valor === valor}
          className={`h-7 rounded-btn px-2.5 text-xs font-medium transition-colors ${
            o.valor === valor ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
          }`}
        >
          {o.texto}
        </button>
      ))}
    </div>
  )
}

const ejeX = (categorias: string[]): ApexOptions['xaxis'] => ({
  categories: categorias,
  labels: { style: { fontSize: '11px', colors: COLOR.textoEje } },
  axisBorder: { show: false },
  axisTicks: { show: false },
  crosshairs: { stroke: { color: COLOR.marinoSuave, dashArray: 4 } },
})
const ejeY: ApexOptions['yaxis'] = {
  min: 0,
  forceNiceScale: true,
  labels: { style: { fontSize: '11px', colors: COLOR.textoEje }, formatter: (v: number) => `${Math.round(v)}` },
}
const base: ApexOptions = {
  chart: { fontFamily: 'inherit', toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: true, speed: 600 } },
  grid: { borderColor: COLOR.rejilla, strokeDashArray: 4, padding: { left: 8, right: 8 } },
  dataLabels: { enabled: false },
  legend: { position: 'top', horizontalAlign: 'left', fontSize: '12px', labels: { colors: '#64748B' }, markers: { size: 5, offsetX: -3 }, itemMargin: { horizontal: 10 } },
  tooltip: { theme: 'dark', style: { fontSize: '12px' } },
}

/** Área suave con degradado (registros por mes). */
export function GraficoArea({ categorias, series, alto = 260 }: {
  categorias: string[]
  series: { name: string; data: number[]; color: string }[]
  alto?: number
}) {
  const options: ApexOptions = {
    ...base,
    colors: series.map((s) => s.color),
    stroke: { curve: 'monotoneCubic', width: 2.5 },
    fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.28, opacityTo: 0.02, stops: [0, 95] } },
    markers: { size: 4, strokeWidth: 2, strokeColors: '#fff', hover: { size: 6 } },
    xaxis: ejeX(categorias),
    yaxis: ejeY,
  }
  return <ApexChart type="area" options={options} series={series.map(({ name, data }) => ({ name, data }))} height={alto} />
}

/** Columnas con esquinas rectas (una serie, colores por barra). */
export function GraficoColumnas({ categorias, valores, colores, alto = 260 }: {
  categorias: string[]
  valores: number[]
  colores: string[]
  alto?: number
}) {
  const options: ApexOptions = {
    ...base,
    colors: colores,
    plotOptions: { bar: { columnWidth: '38%', distributed: true, borderRadius: 0 } },
    fill: { opacity: 1 },
    legend: { show: false },
    states: { hover: { filter: { type: 'darken' } } },
    xaxis: ejeX(categorias),
    yaxis: ejeY,
    tooltip: { ...base.tooltip, y: { formatter: (v: number) => `${v} usuario${v === 1 ? '' : 's'}` } },
  }
  return <ApexChart type="bar" options={options} series={[{ name: 'Usuarios', data: valores }]} height={alto} />
}

/** Dona con el total al centro y leyenda con cantidad y porcentaje debajo. */
export function DonaEstados({ datos, etiquetaTotal }: {
  datos: { nombre: string; valor: number; color: string }[]
  etiquetaTotal: string
}) {
  const visibles = datos.filter((d) => d.valor > 0)
  const total = visibles.reduce((s, d) => s + d.valor, 0)
  const options: ApexOptions = {
    chart: { fontFamily: 'inherit', animations: { enabled: true, speed: 600 } },
    labels: visibles.map((d) => d.nombre),
    colors: visibles.map((d) => d.color),
    legend: { show: false },
    dataLabels: { enabled: false },
    stroke: { width: 4, colors: ['#fff'] },
    tooltip: { theme: 'dark', y: { formatter: (v: number) => `${v} proyecto${v === 1 ? '' : 's'}` } },
    plotOptions: {
      pie: {
        donut: {
          size: '74%',
          labels: {
            show: true,
            name: { show: true, offsetY: 18, fontSize: '12px', color: '#64748B' },
            value: { show: true, offsetY: -14, fontSize: '28px', fontWeight: 700, color: COLOR.marino },
            total: { show: true, showAlways: true, label: etiquetaTotal, fontSize: '12px', color: '#64748B', formatter: () => String(total) },
          },
        },
      },
    },
  }
  return (
    <div className="px-5 pb-5">
      <ApexChart type="donut" options={options} series={visibles.map((d) => d.valor)} height={220} />
      <ul className="mt-3 space-y-2">
        {visibles.map((d) => (
          <li key={d.nombre} className="flex items-center gap-2.5 text-[13px]">
            <span className="h-2.5 w-2.5 shrink-0" style={{ backgroundColor: d.color }} />
            <span className="font-medium text-ink">{d.nombre}</span>
            <span className="text-xs text-ink-light">({total ? Math.round((d.valor / total) * 100) : 0}%)</span>
            <span className="ml-auto tabular-nums text-ink-muted">{d.valor}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
