import { Plus, Radio } from 'lucide-react'
import Tooltip from '@/components/ui/Tooltip'
import { formatCurrency, formatDate } from '@/lib/formatters'
import type { ParticipanteProyecto, Proyecto } from '@/types/proyectos'
import { PARTICIPANTE_AVATAR_COLORS, ROL_PARTICIPANTE_LABELS, iniciales } from './constantes'

interface Props {
  proyecto: Proyecto
  participantes: ParticipanteProyecto[]
  actividadesCompletadas: number
  actividadesTotal: number
  diasRestantes: number | null
  puedeAgregarIntegrante: boolean
  onAgregarIntegrante: () => void
  onVerParticipantes: () => void
  /** HU-18: muestra el interruptor de monitoreo (responsable, coordinador o admin). */
  puedeGestionarMonitoreo: boolean
  monitoreoActivo: boolean
  /** El interruptor solo es interactivo si el estado es APROBADO o EN_EJECUCION. */
  monitoreoHabilitado: boolean
  /** Texto del tooltip cuando el interruptor está deshabilitado. */
  motivoMonitoreoDeshabilitado: string
  onCambiarMonitoreo: (activar: boolean) => void
}

/** Interruptor accesible (role="switch") para el monitoreo ambiental (HU-18). */
function InterruptorMonitoreo({
  activo, habilitado, motivoDeshabilitado, onCambiar,
}: {
  activo: boolean
  habilitado: boolean
  motivoDeshabilitado: string
  onCambiar: (activar: boolean) => void
}) {
  return (
    <section aria-labelledby="monitoreo-titulo">
      <h2 id="monitoreo-titulo" className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
        <Radio size={13} aria-hidden="true" /> Monitoreo ambiental
      </h2>
      <Tooltip content={motivoDeshabilitado} position="top" disabled={habilitado}>
        <button
          type="button"
          role="switch"
          aria-checked={activo}
          aria-label="Monitoreo ambiental"
          disabled={!habilitado}
          onClick={() => onCambiar(!activo)}
          className="flex w-full items-center justify-between gap-3 rounded-btn border border-line bg-white px-3 py-2.5 text-left transition-colors enabled:hover:bg-bg-soft disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${activo ? 'bg-emerald-500' : 'bg-line-strong'}`} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-ink">{activo ? 'Activado' : 'Desactivado'}</span>
              <span className="block text-[11.5px] text-ink-muted">
                {activo ? 'Recibiendo mediciones' : 'Sin dispositivos ni mediciones'}
              </span>
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none ${activo ? 'bg-ink' : 'bg-line-strong'}`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform motion-reduce:transition-none ${activo ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
          </span>
        </button>
      </Tooltip>
    </section>
  )
}

function Fila({ etiqueta, children, tono }: { etiqueta: string; children: React.ReactNode; tono?: 'alerta' | 'peligro' }) {
  const color = tono === 'peligro' ? 'text-status-error' : tono === 'alerta' ? 'text-[#B45309]' : 'text-ink'
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 py-2.5">
      <dt className="text-[12.5px] text-ink-muted">{etiqueta}</dt>
      <dd className={`text-right text-[13px] font-semibold ${color}`}>{children}</dd>
    </div>
  )
}

/** Columna lateral con los datos clave del proyecto y sus integrantes. */
export default function FichaDatosClave({
  proyecto, participantes, actividadesCompletadas, actividadesTotal, diasRestantes,
  puedeAgregarIntegrante, onAgregarIntegrante, onVerParticipantes,
  puedeGestionarMonitoreo, monitoreoActivo, monitoreoHabilitado,
  motivoMonitoreoDeshabilitado, onCambiarMonitoreo,
}: Props) {
  const p = proyecto.presupuesto
  const ejecutado = p ? Number(p.monto_ejecutado) : 0
  const vencido = diasRestantes !== null && diasRestantes < 0

  return (
    <div className="space-y-6">
      <section aria-labelledby="datos-clave-titulo">
        <h2 id="datos-clave-titulo" className="mb-1 text-sm font-semibold text-ink">Datos clave</h2>
        <dl className="divide-y divide-line">
          <Fila etiqueta="Coordinador académico">{proyecto.coordinador_academico_nombre || '—'}</Fila>
          {proyecto.fecha_fin_real && <Fila etiqueta="Fin real">{formatDate(proyecto.fecha_fin_real)}</Fila>}
          {diasRestantes !== null && !proyecto.fecha_fin_real && (
            <Fila etiqueta="Plazo" tono={diasRestantes <= 0 ? 'peligro' : diasRestantes <= 30 ? 'alerta' : undefined}>
              {vencido ? `${Math.abs(diasRestantes)} días vencido` : `${diasRestantes} días restantes`}
            </Fila>
          )}
          <Fila etiqueta="Actividades completadas">{actividadesCompletadas}/{actividadesTotal}</Fila>
          <Fila etiqueta="Participantes">{participantes.length}</Fila>
          {p && ejecutado > 0 && <Fila etiqueta="Presupuesto ejecutado">{formatCurrency(p.monto_ejecutado)}</Fila>}
          {p && ejecutado > 0 && <Fila etiqueta="Saldo">{formatCurrency(p.monto_saldo)}</Fila>}
        </dl>
      </section>

      {puedeGestionarMonitoreo && (
        <InterruptorMonitoreo
          activo={monitoreoActivo}
          habilitado={monitoreoHabilitado}
          motivoDeshabilitado={motivoMonitoreoDeshabilitado}
          onCambiar={onCambiarMonitoreo}
        />
      )}

      <section aria-labelledby="integrantes-titulo">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="integrantes-titulo" className="text-sm font-semibold text-ink">Integrantes</h2>
          {participantes.length > 0 && (
            <button type="button" onClick={onVerParticipantes} className="text-[12px] font-semibold text-ink underline-offset-2 hover:underline">
              Ver todos
            </button>
          )}
        </div>
        {participantes.length === 0 ? (
          <p className="py-1 text-[13px] text-ink-muted">Aún no hay integrantes en este proyecto.</p>
        ) : (
          <ul className="space-y-2.5">
            {participantes.slice(0, 4).map((pt) => (
              <li key={pt.id} className="flex items-center gap-3">
                <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${PARTICIPANTE_AVATAR_COLORS[pt.rol] || PARTICIPANTE_AVATAR_COLORS.ESTUDIANTE}`}>
                  {iniciales(pt.usuario_nombre)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-ink">{pt.usuario_nombre || '—'}</p>
                  <p className="text-[11.5px] text-ink-muted">{ROL_PARTICIPANTE_LABELS[pt.rol] || pt.rol}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {puedeAgregarIntegrante && (
          <button
            type="button"
            onClick={onAgregarIntegrante}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-btn border border-line-strong bg-white text-[13px] font-medium text-ink transition-colors hover:bg-bg-soft"
          >
            <Plus size={14} aria-hidden="true" /> Agregar integrante
          </button>
        )}
      </section>
    </div>
  )
}
