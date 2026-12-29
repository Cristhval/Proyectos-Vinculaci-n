import { LineChart } from 'lucide-react'
import type { KeyboardEvent } from 'react'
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

export default function FilaDispositivo({
  dispositivo, puedeGestionar, fechaRelativa, onAbrir, onEditar, onRegenerarToken, onDarDeBaja,
}: Props) {
  const activarConTeclado = (evento: KeyboardEvent<HTMLTableRowElement>) => {
    if (evento.target !== evento.currentTarget) return
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault()
      onAbrir()
    }
  }

  return (
    <tr
      tabIndex={0}
      aria-label={`Abrir monitoreo de ${dispositivo.nombre}`}
      onClick={onAbrir}
      onKeyDown={activarConTeclado}
      className="h-[60px] cursor-pointer border-b border-line bg-white transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink/30 motion-reduce:transition-none"
    >
      <td className="max-w-0 px-3 py-2">
        <span className="block truncate text-sm font-semibold text-ink" title={dispositivo.nombre}>{dispositivo.nombre}</span>
        <span className="mt-0.5 block truncate font-mono text-xs text-ink-muted" title={dispositivo.identificador}>
          {dispositivo.identificador}
        </span>
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-nowrap items-center gap-1 overflow-hidden">
          {dispositivo.mide_temperatura && <ChipVariable variable="temperatura" />}
          {dispositivo.mide_humedad && <ChipVariable variable="humedad" />}
          {dispositivo.mide_co2 && <ChipVariable variable="co2" />}
        </div>
      </td>
      <td className="px-3 py-2"><EstadoConexionBadge dispositivo={dispositivo} /></td>
      <td className="px-3 py-2">
        {dispositivo.ultima_lectura ? (
          <span className="block leading-tight" title={formatDateTime(dispositivo.ultima_lectura)}>
            <span className="block text-[13px] text-ink-texto">{fechaRelativa(dispositivo.ultima_lectura)}</span>
            <span className="mt-0.5 block text-[11px] text-ink-muted">{formatDateTime(dispositivo.ultima_lectura)}</span>
          </span>
        ) : <span className="text-xs text-ink-muted">Sin lecturas</span>}
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center justify-end gap-1" onClick={(evento) => evento.stopPropagation()}>
          <button
            type="button"
            onClick={onAbrir}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-btn border border-line-strong bg-white px-2.5 text-xs font-medium text-ink transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 motion-reduce:transition-none"
          >
            <LineChart size={14} aria-hidden="true" /> Ver monitoreo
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
      </td>
    </tr>
  )
}
