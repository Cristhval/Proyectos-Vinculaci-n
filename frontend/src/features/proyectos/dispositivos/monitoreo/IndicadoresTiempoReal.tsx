import { formatDistanceToNow, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { Clock, Thermometer, Droplets, Wind } from 'lucide-react'
import type { ReactNode } from 'react'
import { Bloque } from '@/components/panel/Bloques'
import { formatDateTime } from '@/lib/formatters'
import type { Dispositivo, Medicion, VariableMedicion } from '@/types/iot'
import EstadoConexionBadge from '../EstadoConexionBadge'
import { formatValor, type MetaVariable } from './variables'

const ICONO: Record<VariableMedicion, ReactNode> = {
  temperatura: <Thermometer size={16} aria-hidden="true" />,
  humedad: <Droplets size={16} aria-hidden="true" />,
  co2: <Wind size={16} aria-hidden="true" />,
}

interface Props {
  dispositivo: Dispositivo
  variables: MetaVariable[]
  ultima: Medicion | null
  cargando: boolean
}

/** Tarjeta de un indicador: valor grande, unidad y color institucional de la variable. */
function Indicador({ meta, valor }: { meta: MetaVariable; valor: number | null }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <div className="flex items-center gap-2 text-ink-muted">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md" style={{ color: meta.color, backgroundColor: `${meta.color}1A` }}>
          {ICONO[meta.clave]}
        </span>
        <span className="text-[12px] font-medium uppercase tracking-[0.06em]">{meta.etiqueta}</span>
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none text-ink tabular-nums">
        {valor == null ? '—' : valor.toFixed(meta.decimales)}
        {valor != null && <span className="ml-1 text-[14px] font-medium text-ink-muted">{meta.unidad}</span>}
      </p>
    </div>
  )
}

/** Tiempo real: último valor por variable, hora de la lectura y estado de conexión. */
export default function IndicadoresTiempoReal({ dispositivo, variables, ultima, cargando }: Props) {
  const hora = ultima?.fecha_hora ?? dispositivo.ultima_lectura
  return (
    <Bloque titulo="Tiempo real">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
          <Clock size={13} aria-hidden="true" />
          {hora ? (
            <>Última lectura {formatDistanceToNow(parseISO(hora), { addSuffix: true, locale: es })} · {formatDateTime(hora)}</>
          ) : (
            'Sin lecturas todavía'
          )}
        </span>
        <span className="inline-flex items-center gap-2">
          <EstadoConexionBadge dispositivo={dispositivo} />
          <span className="text-[11px] text-ink-light">Se actualiza cada minuto</span>
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {variables.map((meta) => (
          <Indicador key={meta.clave} meta={meta} valor={cargando && !ultima ? null : (ultima?.[meta.clave] ?? null)} />
        ))}
      </div>
      {ultima && (
        <p className="sr-only">
          {variables.map((v) => `${v.etiqueta}: ${formatValor(ultima[v.clave], v)}`).join(', ')}
        </p>
      )}
    </Bloque>
  )
}
