import { Link } from 'react-router-dom'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  Plus, Pencil, Trash2, CheckCircle2, XCircle, LogIn, Activity,
  AlertOctagon, AlertTriangle, Bell, BellRing, FolderKanban,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Alerta } from '@/types/seguimiento'
import type { Auditoria } from '@/types/auditoria'

/* ── Listas del panel con icono en recuadro, título, detalle y tiempo ── */

const hace = (iso: string) => formatDistanceToNow(parseISO(iso), { addSuffix: false, locale: es })

/** Recuadro del icono (cuadrado, fondo suave del tono). */
function Recuadro({ icono: Icono, tono }: { icono: LucideIcon; tono: string }) {
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center ${tono}`}>
      <Icono size={17} strokeWidth={1.8} />
    </span>
  )
}

/* Strategy: cada prioridad / acción define su icono y su tono. */
const PRIORIDAD: Record<string, { icono: LucideIcon; tono: string; texto: string }> = {
  URGENTE: { icono: AlertOctagon, tono: 'bg-red-50 text-red-600', texto: 'Urgente' },
  ALTA: { icono: AlertTriangle, tono: 'bg-naranja-suave text-naranja', texto: 'Alta' },
  MEDIA: { icono: BellRing, tono: 'bg-[#EEF2F8] text-ink-2', texto: 'Media' },
  BAJA: { icono: Bell, tono: 'bg-[#F1F5F9] text-slate-500', texto: 'Baja' },
}

export function ListaAlertasPanel({ alertas }: { alertas: Alerta[] }) {
  return (
    <ul className="px-2 pb-3">
      {alertas.map((a) => {
        const p = PRIORIDAD[a.prioridad] ?? PRIORIDAD.BAJA!
        const contenido = (
          <>
            <Recuadro icono={p.icono} tono={p.tono} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{a.mensaje}</p>
                <span className="shrink-0 text-[11px] text-ink-light">{hace(a.creado_en)}</span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                <span>Prioridad {p.texto.toLowerCase()}</span>
                {a.proyecto_codigo && (
                  <>
                    <span className="text-ink-light">·</span>
                    <FolderKanban size={11} strokeWidth={2} className="text-naranja" />
                    <span>{a.proyecto_codigo}</span>
                  </>
                )}
              </p>
            </div>
          </>
        )
        return (
          <li key={a.id}>
            {a.enlace ? (
              <Link to={a.enlace} className="flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-bg-soft">{contenido}</Link>
            ) : (
              <div className="flex items-start gap-3 px-3 py-2.5">{contenido}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

const ACCION: Record<string, { verbo: string; icono: LucideIcon; tono: string }> = {
  CREAR: { verbo: 'Creó', icono: Plus, tono: 'bg-emerald-50 text-emerald-600' },
  ACTUALIZAR: { verbo: 'Actualizó', icono: Pencil, tono: 'bg-[#EEF2F8] text-ink-2' },
  ELIMINAR: { verbo: 'Eliminó', icono: Trash2, tono: 'bg-red-50 text-red-600' },
  APROBAR: { verbo: 'Aprobó', icono: CheckCircle2, tono: 'bg-emerald-50 text-emerald-600' },
  RECHAZAR: { verbo: 'Rechazó', icono: XCircle, tono: 'bg-naranja-suave text-naranja' },
  INICIAR_SESION: { verbo: 'Inició sesión', icono: LogIn, tono: 'bg-[#F1F5F9] text-slate-500' },
}

const entidadLegible = (e: string) => e.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()

export function ListaActividadPanel({ registros }: { registros: Auditoria[] }) {
  return (
    <ul className="px-2 pb-3">
      {registros.map((r) => {
        const a = ACCION[r.accion] ?? { verbo: r.accion.toLowerCase(), icono: Activity, tono: 'bg-[#F1F5F9] text-slate-500' }
        const detalle = r.accion === 'INICIAR_SESION' ? 'Acceso al sistema' : `${entidadLegible(r.entidad)}${r.entidad_id ? ` ${r.entidad_id}` : ''}`
        return (
          <li key={r.id} className="flex items-start gap-3 px-3 py-2.5">
            <Recuadro icono={a.icono} tono={a.tono} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{r.usuario_nombre || 'Sistema'}</p>
                <span className="shrink-0 text-[11px] text-ink-light">{hace(r.creado_en)}</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-ink-muted">
                <span className="font-medium text-ink-2">{a.verbo}</span> {detalle}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
