import { LineChart } from 'lucide-react'
import type { Dispositivo } from '@/types/iot'
import { formatDateTime } from '@/lib/formatters'
import EstadoConexionBadge from './EstadoConexionBadge'
import ChipVariable from './ChipVariable'
import MenuAccionesDispositivo from './MenuAccionesDispositivo'

interface Props {
  dispositivo: Dispositivo
  puedeGestionar: boolean
  fechaRelativa: (fecha: string | null) => string
  onAbrir: () => void
  onEditar: () => void
  onRegenerarToken: () => void
  onDarDeBaja: () => void
}

export default function TarjetaDispositivo({
  dispositivo, puedeGestionar, fechaRelativa, onAbrir, onEditar, onRegenerarToken, onDarDeBaja,
}: Props) {
  return (
    <article className="rounded-lg border border-line bg-white p-3">
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-ink" title={dispositivo.nombre}>{dispositivo.nombre}</h3>
          <p className="mt-0.5 truncate font-mono text-xs text-ink-muted" title={dispositivo.identificador}>
            {dispositivo.identificador}
          </p>
        </div>
        <EstadoConexionBadge dispositivo={dispositivo} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-nowrap items-center gap-1 overflow-hidden">
          {dispositivo.mide_temperatura && <ChipVariable variable="temperatura" />}
          {dispositivo.mide_humedad && <ChipVariable variable="humedad" />}
          {dispositivo.mide_co2 && <ChipVariable variable="co2" />}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onAbrir}
            className="inline-flex h-9 items-center gap-1 rounded-btn border border-line-strong bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 motion-reduce:transition-none"
          >
            <LineChart size={14} aria-hidden="true" /> Ver
          </button>
          {puedeGestionar && (
            <MenuAccionesDispositivo
              dispositivo={dispositivo}
              onEditar={onEditar}
              onRegenerarToken={onRegenerarToken}
              onDarDeBaja={onDarDeBaja}
            />
          )}
        </div>
      </div>
      <p className="mt-2 text-xs text-ink-muted">
        Última lectura: {dispositivo.ultima_lectura ? (
          <span title={formatDateTime(dispositivo.ultima_lectura)}>{fechaRelativa(dispositivo.ultima_lectura)}</span>
        ) : 'sin lecturas'}
      </p>
    </article>
  )
}
