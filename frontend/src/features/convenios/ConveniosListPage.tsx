import { useEffect, useState, useCallback, useRef } from 'react'
import InsigniaEstado from '@/components/ui/InsigniaEstado'
import { SkeletonTabla } from '@/components/ui/Skeleton'
import { useNavigate } from 'react-router-dom'
import {
  Plus, Search, X, Handshake, Filter, RotateCcw,
  ChevronDown, Clock, ClipboardCheck, AlertCircle, FileText,
  Link2, Building2, Tag, Calendar,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { conveniosApi } from '@/api/convenios'
import { proyectoConveniosApi } from '@/api/convenios'
import { useAuthStore } from '@/store/authStore'
import { usePermissions } from '@/hooks/usePermissions'
import ConfirmModal from '@/components/ui/ConfirmModal'
import Tooltip from '@/components/ui/Tooltip'
import ActionIcon from '@/components/ui/ActionIcon'
import Pildora from '@/components/ui/Pildora'
import BotonCopiar from '@/components/ui/BotonCopiar'
import BotonActualizar from '@/components/ui/BotonActualizar'
import Paginacion from '@/components/ui/Paginacion'
import Tendencia, { compararPeriodos, fechasRecientes, type DatosTendencia } from '@/components/ui/Tendencia'
import {
  ESTADO_CONVENIO_LABELS, ESTADO_CONVENIO_BADGE,
  TIPO_CONVENIO_LABELS,
} from '@/lib/constants'
import { formatDate } from '@/lib/formatters'
import type { Convenio } from '@/types/convenios'
import { Metrica as StatCard, claseResumen } from '@/components/panel/Metricas'

const PAGE_SIZE_OPTIONS = [10, 20, 50]

const ESTADOS = [
  { value: '', label: 'Todos los estados' },
  { value: 'BORRADOR', label: 'Borrador' },
  { value: 'EN_REVISION', label: 'En revisión' },
  { value: 'VIGENTE', label: 'Vigente' },
  { value: 'VENCIDO', label: 'Vencido' },
  { value: 'SUSPENDIDO', label: 'Suspendido' },
  { value: 'FINALIZADO', label: 'Finalizado' },
  { value: 'CANCELADO', label: 'Cancelado' },
]

const TIPOS = [
  { value: '', label: 'Todos los tipos' },
  { value: 'MARCO', label: 'Marco' },
  { value: 'ESPECIFICO', label: 'Específico' },
  { value: 'COOPERACION', label: 'Cooperación' },
  { value: 'OTRO', label: 'Otro' },
]

const ROLES_CAN_CREATE: string[] = ['ADMIN', 'COORDINADOR']

interface Stats {
  total: number
  vigentes: number
  porVencer: number
  vencidos: number
}

function getInitials(name: string): string {
  if (!name) return '·'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + (parts[1]?.[0] ?? '')).toUpperCase()
}


export default function ConveniosListPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { isAdmin, isCoordinadorOrAbove } = usePermissions()
  const rol = user?.rol || 'ESTUDIANTE'

  const basePath = `/${rol.toLowerCase()}/convenios`

  const [convenios, setConvenios] = useState<Convenio[]>([])
  const [total, setTotal] = useState(0)
  const [proyectoCounts, setProyectoCounts] = useState<Record<number, number>>({})
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [estado, setEstado] = useState('')
  const [tipo, setTipo] = useState('')

  const [stats, setStats] = useState<Stats>({ total: 0, vigentes: 0, porVencer: 0, vencidos: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [tendencia, setTendencia] = useState<DatosTendencia | null>(null)

  const [deleteId, setDeleteId] = useState<number | null>(null)

  const [colWidths, setColWidths] = useState<Record<string, number>>({
    codigo: 160,
    objeto: 320,
    vigencia: 200,
  })
  const [resizing, setResizing] = useState(false)
  const activeCol = useRef<string | null>(null)
  const startX = useRef(0)
  const startWidth = useRef(0)

  const canCreate = ROLES_CAN_CREATE.includes(rol)
  const canEdit = isAdmin() || isCoordinadorOrAbove()
  const canDelete = isAdmin()

  const subtitle =
    rol === 'ADMIN' || rol === 'COORDINADOR'
      ? 'Gestión de todos los convenios de vinculación del sistema.'
      : rol === 'DOCENTE'
        ? 'Convenios vinculados a mi actividad académica.'
        : 'Convenios activos en los que participo.'

  const hasActiveFilters = !!search || !!estado || !!tipo
  const activeFilterChips = [
    search && { key: 'search', label: `“${search}”`, onRemove: () => { setSearch(''); setSearchInput(''); setPage(1) } },
    estado && { key: 'estado', label: ESTADOS.find(e => e.value === estado)?.label || estado, onRemove: () => { setEstado(''); setPage(1) } },
    tipo && { key: 'tipo', label: TIPOS.find(t => t.value === tipo)?.label || tipo, onRemove: () => { setTipo(''); setPage(1) } },
  ].filter(Boolean) as { key: string; label: string; onRemove: () => void }[]

  const loadStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const count = async (params: Record<string, string>) => {
        const { data } = await conveniosApi.list({ ...params, page_size: '1' })
        return data.count
      }
      const [total, vigentes, suspendidos, finalizados, cancelados, borradores, enRevision] = await Promise.all([
        count({}),
        count({ estado: 'VIGENTE' }),
        count({ estado: 'SUSPENDIDO' }),
        count({ estado: 'FINALIZADO' }),
        count({ estado: 'CANCELADO' }),
        count({ estado: 'BORRADOR' }),
        count({ estado: 'EN_REVISION' }),
      ])

      let porVencer = 0
      let vencidos = 0
      try {
        const now = new Date()
        const { data } = await conveniosApi.list({ estado: 'VIGENTE', page_size: '200' })
        data.results.forEach((c) => {
          if (!c.fecha_fin) return
          const fin = new Date(c.fecha_fin)
          const diffDays = Math.ceil((fin.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
          if (diffDays < 0) vencidos += 1
          else if (diffDays <= 30) porVencer += 1
        })
      } catch {
        /* silencioso */
      }

      void suspendidos
      void finalizados
      void cancelados
      void borradores
      void enRevision
      setStats({ total, vigentes, porVencer, vencidos })
      // Tendencia: convenios registrados en las últimas 4 semanas frente a las 4 anteriores.
      const { todas } = await fechasRecientes((pagina) =>
        conveniosApi.list({ page: String(pagina), page_size: '100', ordering: '-creado_en' }).then((r) => r.data),
      )
      setTendencia(compararPeriodos(todas))
    } catch {
      /* silencioso */
    } finally {
      setStatsLoading(false)
    }
  }, [])

  const loadConvenios = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {
        page: String(page),
        page_size: String(pageSize),
      }
      if (search) params.search = search
      if (estado) params.estado = estado
      if (tipo) params.tipo = tipo

      const { data } = await conveniosApi.list(params)
      setConvenios(data.results)
      setTotal(data.count)

      // Cargar conteo de proyectos vinculados para cada convenio
      try {
        const { data: vinculacionesData } = await proyectoConveniosApi.list({ page_size: '500' })
        const counts: Record<number, number> = {}
        vinculacionesData.results.forEach((v) => {
          const cid = typeof v.convenio === 'object' ? v.convenio.id : v.convenio
          counts[cid] = (counts[cid] || 0) + 1
        })
        setProyectoCounts(counts)
      } catch {
        /* silencioso */
      }
    } catch {
      toast.error('Error al cargar los convenios')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, search, estado, tipo])

  useEffect(() => { loadConvenios() }, [loadConvenios])
  useEffect(() => { loadStats() }, [loadStats])

  const handleSearch = () => {
    setPage(1)
    setSearch(searchInput.trim())
  }
  const handleClear = () => {
    setSearchInput('')
    setSearch('')
    setEstado('')
    setTipo('')
    setPage(1)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      await conveniosApi.delete(deleteId)
      toast.success('Convenio eliminado correctamente')
      if (convenios.length === 1 && page > 1) {
        setPage(page - 1)
      } else {
        loadConvenios()
        loadStats()
      }
    } catch {
      toast.error('No se pudo eliminar el convenio')
    } finally {
      setDeleteId(null)
    }
  }

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  const handleViewConvenio = (id: number) => {
    navigate(`${basePath}/${id}`)
  }

  const handleEditConvenio = (id: number) => {
    navigate(`${basePath}/${id}/editar`)
  }

  const handleResizeStart = useCallback((colKey: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    activeCol.current = colKey
    startX.current = e.clientX
    startWidth.current = colWidths[colKey] ?? 100
    setResizing(true)

    const handleMouseMove = (ev: MouseEvent) => {
      const diff = ev.clientX - startX.current
      const newWidth = Math.max(100, Math.min(600, startWidth.current + diff))
      setColWidths((prev) => ({ ...prev, [colKey]: newWidth }))
    }

    const handleMouseUp = () => {
      activeCol.current = null
      setResizing(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [colWidths])

  const Resizer = ({ colKey }: { colKey: string }) => {
    const [hover, setHover] = useState(false)
    return (
      <div
        onMouseDown={handleResizeStart(colKey)}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className="absolute right-0 top-0 bottom-0 cursor-col-resize transition-all"
        style={{
          width: resizing || hover ? '3px' : '2px',
          background: resizing || hover ? '#16A34A' : '#D1D5DB',
          opacity: resizing || hover ? 1 : 0.4,
        }}
      />
    )
  }

  return (
    <div className="space-y-6">
      {/* ═══════════════ HEADER ═══════════════ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <h1 className="text-2xl md:text-3xl font-bold text-ink tracking-tight leading-tight">
            {rol === 'ADMIN' || rol === 'COORDINADOR' ? 'Convenios' : 'Mis convenios'}
          </h1>
          {!statsLoading && (
            <span className="inline-flex items-center px-2 py-0.5 text-2xs font-semibold rounded-full bg-naranja-suave text-naranja-hover">
              {stats.total} en total
            </span>
          )}
        </div>
        <p className="text-sm text-ink-muted max-w-xl">{subtitle}</p>
      </div>
        <BotonActualizar onActualizar={() => Promise.all([loadConvenios(), loadStats()])} mensaje="Lista de convenios actualizada" />
      </div>

      {/* ═══════════════ STATS ═══════════════ */}
      <div className={claseResumen}>
        <StatCard label="Total convenios" value={stats.total} icon={Handshake} accent="indigo" loading={statsLoading} extra={tendencia && <Tendencia datos={tendencia} que="Convenios registrados" />} />
        <StatCard label="Vigentes" value={stats.vigentes} icon={ClipboardCheck} accent="emerald" loading={statsLoading} />
        <StatCard label="Por vencer (30 días)" value={stats.porVencer} icon={Clock} accent="sky" loading={statsLoading} />
        <StatCard label="Vencidos" value={stats.vencidos} icon={AlertCircle} accent="rose" loading={statsLoading} />
      </div>

      {/* ═══════════════ FILTROS ═══════════════ */}
      <div className="bg-white border border-line rounded-card shadow-xs">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-line">
          <Filter size={14} className="text-ink-muted" />
          <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">Filtros</h3>
          {hasActiveFilters && (
            <span className="inline-flex items-center px-1.5 py-0.5 text-2xs font-bold rounded-full bg-emerald-100 text-emerald-700">
              {[search, estado, tipo].filter(Boolean).length} activos
            </span>
          )}
        </div>
        <div className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs font-medium text-ink-muted mb-1.5">Buscar</label>
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-light pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="w-full h-9 pl-9 pr-3 border border-line rounded-btn bg-white text-sm text-ink placeholder:text-ink-light focus:outline-none focus:ring-2 focus:ring-ink/10 focus:border-ink transition-all"
                  placeholder="Código, objeto o contraparte..."
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <label className="block text-xs font-medium text-ink-muted mb-1.5">Estado</label>
              <SelectInput
                value={estado}
                onChange={(v) => { setEstado(v); setPage(1) }}
                options={ESTADOS}
                placeholder="Todos los estados"
              />
            </div>
            <div className="w-full sm:w-48">
              <label className="block text-xs font-medium text-ink-muted mb-1.5">Tipo</label>
              <SelectInput
                value={tipo}
                onChange={(v) => { setTipo(v); setPage(1) }}
                options={TIPOS}
                placeholder="Todos los tipos"
              />
            </div>
            <button
              onClick={handleSearch}
              className="inline-flex items-center justify-center gap-2 h-9 px-4 text-sm font-semibold rounded-btn bg-ink text-white hover:bg-ink/90 btn-glow transition-all"
            >
              <Search size={14} strokeWidth={2.5} />
              Buscar
            </button>
            <button
              onClick={handleClear}
              disabled={!hasActiveFilters}
              className="inline-flex items-center justify-center gap-2 h-9 px-4 text-sm font-medium rounded-btn border border-line bg-white text-ink hover:bg-bg-soft disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <RotateCcw size={14} />
              Limpiar
            </button>
          </div>
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-dashed border-line">
              <span className="text-2xs font-semibold text-ink-muted uppercase tracking-wider mr-1">Aplicados:</span>
              {activeFilterChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 text-xs font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200"
                >
                  {chip.label}
                  <button
                    onClick={chip.onRemove}
                    className="w-4 h-4 rounded-btn inline-flex items-center justify-center hover:bg-emerald-200/60 transition-colors"
                    title="Quitar filtro"
                  >
                    <X size={10} strokeWidth={2.5} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════ TABLA ═══════════════ */}
      <div className="bg-white border border-line rounded-card shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-5 py-3 border-b border-line">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-semibold text-ink">Listado de convenios</h3>
            {!loading && (
              <span className="text-xs text-ink-muted">
                {from}–{to} de {total}
              </span>
            )}
          </div>
          {canCreate && (
            <button
              onClick={() => navigate(`${basePath}/nuevo`)}
              className="inline-flex items-center justify-center gap-2 h-8 px-3 text-[13px] font-semibold rounded-btn bg-naranja text-white hover:bg-naranja-hover shadow-sm shadow-emerald-600/20 btn-glow transition-all"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span className="hidden sm:inline">Nuevo convenio</span>
              <span className="sm:hidden">Nuevo</span>
            </button>
          )}
        </div>

        {loading ? (
          <SkeletonTabla filas={pageSize} columnas={6} altoFila={68} etiqueta="Cargando convenios…" />
        ) : convenios.length === 0 ? (
          <EmptyConvenios hasFilters={hasActiveFilters} onClear={handleClear} canCreate={canCreate} onCreate={() => navigate(`${basePath}/nuevo`)} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-separate border-spacing-0">
              <thead>
                <tr>
                  <Th resizable colWidth={colWidths.codigo}>
                    <Resizer colKey="codigo" />
                    Código
                  </Th>
                  <Th resizable colWidth={colWidths.objeto}>
                    <Resizer colKey="objeto" />
                    Objeto / Institución
                  </Th>
                  <Th className="w-[130px]">Estado</Th>
                  <Th resizable colWidth={colWidths.vigencia}>
                    <Resizer colKey="vigencia" />
                    Vigencia
                  </Th>
                  <Th className="w-[100px] text-center">Proyectos</Th>
                  <Th className="w-[80px] text-right">Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {convenios.map((c) => (
                    <ConvenioRow
                      key={c.id}
                      convenio={c}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      proyectoCount={proyectoCounts[c.id] ?? c.proyectos_vinculados_count ?? 0}
                      onView={() => handleViewConvenio(c.id)}
                      onEdit={() => handleEditConvenio(c.id)}
                      onDelete={() => setDeleteId(c.id)}
                      colWidths={colWidths}
                    />
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {total > 0 && !loading && (
        <Paginacion
          page={page}
          pageSize={pageSize}
          total={total}
          opciones={PAGE_SIZE_OPTIONS}
          onPage={setPage}
          onPageSize={(n) => { setPageSize(n); setPage(1) }}
        />
      )}

      <ConfirmModal
        isOpen={deleteId !== null}
        titulo="¿Eliminar este convenio?"
        mensaje="Se eliminará el convenio y toda la información asociada (compromisos, productos y vinculaciones con proyectos). Esta acción no se puede deshacer."
        tono="peligro"
        confirmLabel="Eliminar convenio"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  )
}

function Th({
  children,
  className = '',
  resizable,
  colWidth,
}: {
  children: React.ReactNode
  className?: string
  resizable?: boolean
  colWidth?: number
}) {
  return (
    <th
      className={`px-4 py-2.5 text-left text-[11px] font-semibold text-ink uppercase tracking-wider align-middle relative group border-b border-line ${resizable ? '' : 'whitespace-nowrap'} ${className}`}
      style={resizable && colWidth ? { width: colWidth, minWidth: colWidth } : undefined}
    >
      {children}
    </th>
  )
}


function ConvenioEstadoBadge({ estado }: { estado: string }) {
  const style = ESTADO_CONVENIO_BADGE[estado] ?? ESTADO_CONVENIO_BADGE.BORRADOR!
  return <InsigniaEstado fondo={style.bg} texto={style.text} etiqueta={ESTADO_CONVENIO_LABELS[estado] || estado} />
}

function InstitucionCell({ convenio }: { convenio: Convenio }) {
  if (convenio.institucion) {
    const nombre = convenio.institucion.nombre
    return (
      <div className="flex items-center gap-2 min-w-0">
        <div className={`w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10.5px] font-semibold shrink-0`}>
          {getInitials(nombre)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted truncate" title={nombre}>
            {nombre}
          </p>
        </div>
      </div>
    )
  }
  if (convenio.entidad_contraparte) {
    return (
      <div className="flex items-center gap-2 min-w-0">
        <div className={`w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10.5px] font-semibold shrink-0`}>
          {getInitials(convenio.entidad_contraparte)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted truncate" title={convenio.entidad_contraparte}>
            {convenio.entidad_contraparte}
          </p>
        </div>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-2">
      <div className="w-7 h-7 rounded-full bg-bg-soft ring-1 ring-line flex items-center justify-center text-ink-light">
        <Building2 size={14} />
      </div>
      <span className="text-xs text-ink-light">Sin contraparte</span>
    </div>
  )
}

function VigenciaCell({ inicio, fin, estado }: { inicio: string | null; fin: string | null; estado: string }) {
  const now = new Date()
  const end = fin ? new Date(fin) : null
  const isExpired = estado === 'VENCIDO' || (end && end.getTime() < now.getTime())

  let diffDays: number | null = null
  if (end) {
    diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  }

  let urgencyColor = 'text-ink-muted'
  if (isExpired || (diffDays !== null && diffDays < 0)) {
    urgencyColor = 'text-rose-600'
  } else if (diffDays !== null && diffDays <= 30) {
    urgencyColor = 'text-amber-600'
  }

  let statusText = ''
  if (diffDays !== null) {
    if (diffDays < 0) {
      statusText = `Vencido hace ${Math.abs(diffDays)} días`
    } else if (diffDays === 0) {
      statusText = 'Vence hoy'
    } else {
      statusText = `${diffDays} días restantes`
    }
  }

  return (
    <div className="min-w-[172px] space-y-1">
      <Pildora icono={Calendar} ancho="w-[172px]" titulo="Inicio → fin del convenio">
        {formatDate(inicio)} → {formatDate(fin)}
      </Pildora>
      {statusText && (
        <p className={`pl-1 text-[11px] font-medium ${urgencyColor}`}>
          {statusText}
        </p>
      )}
    </div>
  )
}

function ConvenioRow({
  convenio, canEdit, canDelete, proyectoCount, onView, onEdit, onDelete, colWidths,
}: {
  convenio: Convenio
  canEdit: boolean
  canDelete: boolean
  proyectoCount: number
  onView: () => void
  onEdit: () => void
  onDelete: () => void
  colWidths: Record<string, number>
}) {
  const objetoTruncado = !!convenio.objeto && convenio.objeto.length > 60
  return (
    <tr className="group transition-colors duration-150 hover:bg-bg-soft">
      <td
        className="px-4 py-3.5 align-middle border-b border-line/60"
        style={{ maxWidth: colWidths.codigo }}
      >
        <div className="flex flex-col items-start gap-1">
          <div className="flex items-center gap-1">
            <Pildora ancho="w-[104px]" titulo={convenio.codigo}>{convenio.codigo}</Pildora>
            <BotonCopiar valor={convenio.codigo} etiqueta="código" />
          </div>
          <Pildora icono={Tag} ancho="w-[104px]" titulo={TIPO_CONVENIO_LABELS[convenio.tipo] || convenio.tipo}>
            {TIPO_CONVENIO_LABELS[convenio.tipo] || convenio.tipo}
          </Pildora>
        </div>
      </td>

      <td
        className="px-4 py-3.5 align-middle border-b border-line/60"
        style={{ maxWidth: colWidths.objeto }}
      >
        <div className="min-w-0">
          {convenio.objeto ? (
            <Tooltip content={convenio.objeto} disabled={!objetoTruncado}>
              <p
                className="text-[14px] text-ink leading-snug truncate"
                style={{ fontWeight: 500, maxWidth: '100%' }}
              >
                {objetoTruncado ? convenio.objeto.slice(0, 60) + '…' : convenio.objeto}
              </p>
            </Tooltip>
          ) : (
            <p
              className="text-[14px] text-ink-light italic leading-snug truncate"
              style={{ fontWeight: 400, maxWidth: '100%' }}
            >
              Sin objeto definido
            </p>
          )}
          <div className="mt-1">
            <InstitucionCell convenio={convenio} />
          </div>
        </div>
      </td>

      <td className="px-4 py-3.5 align-middle border-b border-line/60">
        <ConvenioEstadoBadge estado={convenio.estado} />
      </td>

      <td
        className="px-4 py-3.5 align-middle border-b border-line/60"
        style={{ maxWidth: colWidths.vigencia }}
      >
        <VigenciaCell inicio={convenio.fecha_inicio} fin={convenio.fecha_fin} estado={convenio.estado} />
      </td>

      <td className="px-4 py-3.5 align-middle text-center border-b border-line/60">
        <Pildora icono={Link2} ancho="w-[52px]" titulo={`${proyectoCount} proyecto(s) vinculado(s)`}>{proyectoCount}</Pildora>
      </td>

      <td className="px-4 py-3.5 align-middle border-b border-line/60">
        <div className="flex items-center justify-end gap-1">
          <ActionIcon icon="ver" enabled onClick={onView} tooltipActivo="Ver convenio" tooltipDeshabilitado="" />
          <ActionIcon icon="editar" enabled={canEdit} onClick={onEdit} tooltipActivo="Editar convenio" tooltipDeshabilitado="No tienes permiso para editar" />
          <ActionIcon icon="eliminar" enabled={canDelete} onClick={onDelete} tooltipActivo="Eliminar convenio" tooltipDeshabilitado="Solo el administrador puede eliminar" />
        </div>
      </td>
    </tr>
  )
}

function SelectInput({
  value, onChange, options, placeholder,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 appearance-none pl-3 pr-9 border border-line rounded-btn bg-white text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10 focus:border-ink transition-all cursor-pointer"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
    </div>
  )
}

function EmptyConvenios({
  hasFilters, onClear, canCreate, onCreate,
}: {
  hasFilters: boolean
  onClear: () => void
  canCreate: boolean
  onCreate: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-bg-soft flex items-center justify-center mb-4">
        <FileText size={24} className="text-ink-light" />
      </div>
      <h3 className="text-sm font-semibold text-ink">
        {hasFilters ? 'No hay resultados' : 'No hay convenios registrados'}
      </h3>
      <p className="mt-1 text-sm text-ink-muted max-w-sm">
        {hasFilters
          ? 'Intenta ajustar los filtros para encontrar lo que buscas.'
          : 'Comienza creando el primer convenio del sistema.'}
      </p>
      <div className="mt-5 flex items-center gap-2">
        {hasFilters ? (
          <button
            onClick={onClear}
            className="inline-flex items-center gap-2 h-9 px-4 text-sm font-medium rounded-btn border border-line bg-white text-ink hover:bg-bg-soft transition-colors"
          >
            <X size={14} />
            Limpiar filtros
          </button>
        ) : canCreate ? (
          <button
            onClick={onCreate}
            className="inline-flex items-center gap-2 h-9 px-4 text-sm font-semibold rounded-btn bg-naranja text-white hover:bg-naranja-hover transition-colors"
          >
            <Plus size={14} strokeWidth={2.5} />
            Nuevo convenio
          </button>
        ) : null}
      </div>
    </div>
  )
}
