import { useEffect, useState, useCallback } from 'react'
import { SkeletonTabla } from '@/components/ui/Skeleton'
import {
  Plus, Search, X, Building2, Filter, RotateCcw,
  ChevronDown, Mail, Phone, Globe, Hash, MapPin,
  ShieldOff, ShieldCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { institucionesApi } from '@/api/convenios'
import { conveniosApi } from '@/api/convenios'
import { usePermissions } from '@/hooks/usePermissions'
import Modal from '@/components/ui/Modal'
import ConfirmModal from '@/components/ui/ConfirmModal'
import OperationStatusModal from '@/components/ui/OperationStatusModal'
import { useOperacion } from '@/hooks/useOperacion'
import EstadoBadge from '@/components/ui/EstadoBadge'
import ActionIcon from '@/components/ui/ActionIcon'
import Pildora from '@/components/ui/Pildora'
import BotonCopiar from '@/components/ui/BotonCopiar'
import BotonActualizar from '@/components/ui/BotonActualizar'
import Paginacion from '@/components/ui/Paginacion'
import Tendencia, { compararPeriodos, fechasRecientes, type DatosTendencia } from '@/components/ui/Tendencia'
import { CampoForm, SeccionForm, inputForm, BOTON_CANCELAR, BOTON_PRINCIPAL } from '@/components/ui/CampoForm'
import type { Institucion } from '@/types/convenios'
import { Metrica as StatCard, claseResumen } from '@/components/panel/Metricas'

const PAGE_SIZE_OPTIONS = [10, 20, 50]

interface Stats {
  total: number
  activas: number
  inactivas: number
  conConvenios: number
}

export default function InstitucionesListPage() {
  const { isAdmin } = usePermissions()

  const [instituciones, setInstituciones] = useState<Institucion[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [filterActiva, setFilterActiva] = useState('')

  const [stats, setStats] = useState<Stats>({ total: 0, activas: 0, inactivas: 0, conConvenios: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [tendencia, setTendencia] = useState<DatosTendencia | null>(null)

  const [showForm, setShowForm] = useState(false)
  const [editInst, setEditInst] = useState<Institucion | null>(null)
  const [deleteInst, setDeleteInst] = useState<Institucion | null>(null)
  const [deleteInfo, setDeleteInfo] = useState<{ hasConvenios: boolean; loading: boolean } | null>(null)

  /* ───── Stats (carga global, no afectada por paginación) ───── */
  const loadStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const count = async (params: Record<string, string>) => {
        const { data } = await institucionesApi.list({ ...params, page_size: '1' })
        return data.count
      }
      const [total, activas, inactivas] = await Promise.all([
        count({}),
        count({ activa: 'true' }),
        count({ activa: 'false' }),
      ])

      let conConvenios = 0
      try {
        const { data } = await conveniosApi.list({ page_size: '1' })
        conConvenios = data.count
      } catch {
        conConvenios = 0
      }

      setStats({ total, activas, inactivas, conConvenios })
      // Tendencia: instituciones registradas en las últimas 4 semanas frente a las 4 anteriores.
      const { todas } = await fechasRecientes((pagina) =>
        institucionesApi.list({ page: String(pagina), page_size: '100', ordering: '-creado_en' }).then((r) => r.data),
      )
      setTendencia(compararPeriodos(todas))
    } catch {
      /* silencioso */
    } finally {
      setStatsLoading(false)
    }
  }, [])

  /* ───── Lista paginada ───── */
  const loadInstituciones = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {
        page: String(page),
        page_size: String(pageSize),
      }
      if (search) params.search = search
      if (filterActiva) params.activa = filterActiva === 'ACTIVA' ? 'true' : 'false'

      const { data } = await institucionesApi.list(params)
      setInstituciones(data.results)
      setTotal(data.count)
    } catch {
      toast.error('Error al cargar las instituciones')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, search, filterActiva])

  useEffect(() => { loadInstituciones() }, [loadInstituciones])
  useEffect(() => { loadStats() }, [loadStats, page, pageSize, search, filterActiva])

  const handleSearch = () => {
    setPage(1)
    setSearch(searchInput.trim())
  }
  const handleClear = () => {
    setSearchInput('')
    setSearch('')
    setFilterActiva('')
    setPage(1)
  }

  const hasActiveFilters = !!search || !!filterActiva

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  const handleDeleteClick = async (inst: Institucion) => {
    setDeleteInst(inst)
    setDeleteInfo({ hasConvenios: false, loading: true })
    try {
      const { data } = await conveniosApi.list({ institucion: String(inst.id), page_size: '1' })
      const hasConvenios = data.count > 0
      setDeleteInfo({ hasConvenios, loading: false })
    } catch {
      setDeleteInfo({ hasConvenios: false, loading: false })
    }
  }

  const handleDelete = async () => {
    if (!deleteInst) return
    try {
      await institucionesApi.delete(deleteInst.id)
      toast.success('Institución eliminada')
      setDeleteInst(null)
      setDeleteInfo(null)
      loadInstituciones()
      loadStats()
    } catch {
      toast.error('No se pudo eliminar la institución')
    }
  }

  if (!isAdmin()) {
    return (
      <div className="bg-white border border-line rounded-card p-16 text-center">
        <div className="w-14 h-14 rounded-2xl bg-bg-soft mx-auto flex items-center justify-center mb-4">
          <ShieldOff size={28} className="text-ink-light" />
        </div>
        <p className="text-base font-semibold text-ink">Acceso restringido</p>
        <p className="text-sm text-ink-muted mt-1 max-w-sm mx-auto">
          Solo los administradores pueden gestionar instituciones.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* ═══════════════ HEADER ═══════════════ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <h1 className="text-2xl md:text-3xl font-bold text-ink tracking-tight leading-tight">
            Instituciones
          </h1>
          {!statsLoading && (
            <span className="inline-flex items-center px-2 py-0.5 text-2xs font-semibold rounded-full bg-naranja-suave text-naranja-hover">
              {stats.total} en total
            </span>
          )}
        </div>
        <p className="text-sm text-ink-muted max-w-xl">
          Gestión de las instituciones contraparte y entidades externas para convenios de vinculación.
        </p>
      </div>
        <BotonActualizar onActualizar={() => Promise.all([loadInstituciones(), loadStats()])} mensaje="Lista de instituciones actualizada" />
      </div>

      {/* ═══════════════ STATS ═══════════════ */}
      <div className={claseResumen}>
        <StatCard
          label="Total instituciones"
          value={stats.total}
          icon={Building2}
          accent="indigo"
          loading={statsLoading}
          extra={tendencia && <Tendencia datos={tendencia} que="Instituciones registradas" />}
        />
        <StatCard
          label="Activas"
          value={stats.activas}
          icon={ShieldCheck}
          accent="emerald"
          loading={statsLoading}
        />
        <StatCard
          label="Inactivas"
          value={stats.inactivas}
          icon={ShieldOff}
          accent="slate"
          loading={statsLoading}
        />
        <StatCard
          label="Con convenios"
          value={stats.conConvenios}
          icon={Hash}
          accent="amber"
          loading={statsLoading}
        />
      </div>

      {/* ═══════════════ FILTROS ═══════════════ */}
      <div className="bg-white border border-line rounded-card shadow-xs">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-line">
          <Filter size={14} className="text-ink-muted" />
          <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">Filtros</h3>
          {hasActiveFilters && (
            <span className="inline-flex items-center px-1.5 py-0.5 text-2xs font-bold rounded-full bg-emerald-100 text-emerald-700">
              {[search, filterActiva].filter(Boolean).length} activos
            </span>
          )}
        </div>
        <div className="p-5">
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
                  placeholder="Nombre, sigla o correo..."
                />
              </div>
            </div>
            <div className="w-44">
              <label className="block text-xs font-medium text-ink-muted mb-1.5">Estado</label>
              <SelectInput
                value={filterActiva}
                onChange={(v) => { setFilterActiva(v); setPage(1) }}
                options={[
                  { value: '', label: 'Todos los estados' },
                  { value: 'ACTIVA', label: 'Activas' },
                  { value: 'INACTIVA', label: 'Inactivas' },
                ]}
                placeholder="Todos los estados"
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
        </div>
      </div>

      {/* ═══════════════ TABLA ═══════════════ */}
      <div className="bg-white border border-line rounded-card shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-5 py-3 border-b border-line">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-semibold text-ink">Listado de instituciones</h3>
            {!loading && (
              <span className="text-xs text-ink-muted">
                {from}–{to} de {total}
              </span>
            )}
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center justify-center gap-2 h-8 px-3 text-[13px] font-semibold rounded-btn bg-naranja text-white hover:bg-naranja-hover shadow-sm shadow-emerald-600/20 btn-glow transition-all"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span className="hidden sm:inline">Nueva institución</span>
            <span className="sm:hidden">Nueva</span>
          </button>
        </div>

        {loading ? (
          <SkeletonTabla filas={pageSize} columnas={5} altoFila={60} etiqueta="Cargando instituciones…" />
        ) : instituciones.length === 0 ? (
          <EmptyInstituciones hasFilters={hasActiveFilters} onClear={handleClear} onCreate={() => setShowForm(true)} />
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-sm table-fixed min-w-[640px]">
              <thead>
                <tr className="border-b border-line">
                  <Th style={{ width: '35%' }}>Institución</Th>
                  <Th style={{ width: '12%' }} className="text-center">Sigla</Th>
                  <Th style={{ width: '28%' }}>Contacto</Th>
                  <Th style={{ width: '15%' }} className="text-center">Estado</Th>
                  <Th style={{ width: '10%' }} className="text-right">Acciones</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {instituciones.map((inst) => (
                  <tr
                    key={inst.id}
                    className="group hover:bg-emerald-50/40 transition-colors duration-150"
                  >
                    <td className="px-4 py-3 align-middle overflow-hidden">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
                          <Building2 size={15} strokeWidth={1.8} />
                        </div>
                        <div className="min-w-0 overflow-hidden">
                          <p className="font-semibold text-ink text-[13px] truncate" title={inst.nombre}>
                            {inst.nombre}
                          </p>
                          {inst.direccion && (
                            <p className="text-[11px] text-ink-muted truncate" title={inst.direccion}>
                              {inst.direccion}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle text-center overflow-hidden">
                      <Pildora ancho="w-[84px]" titulo={inst.sigla || 'Sin sigla'}>{inst.sigla || '—'}</Pildora>
                    </td>
                    <td className="px-4 py-3 align-middle overflow-hidden">
                      <div className="space-y-0.5 min-w-0 overflow-hidden">
                        {inst.email ? (
                          <div className="flex w-full items-center gap-1.5 text-[12px] text-ink-muted min-w-0" title={inst.email}>
                            <Mail size={10} strokeWidth={2} className="text-naranja flex-shrink-0" />
                            <span className="min-w-0 flex-1 truncate">{inst.email}</span>
                            <BotonCopiar valor={inst.email} etiqueta="correo" />
                          </div>
                        ) : null}
                        {inst.telefono ? (
                          <div className="flex w-full items-center gap-1.5 text-[12px] text-ink-muted min-w-0" title={inst.telefono}>
                            <Phone size={10} strokeWidth={2} className="text-ink-light flex-shrink-0" />
                            <span className="min-w-0 flex-1 truncate tabular-nums">{inst.telefono}</span>
                            <BotonCopiar valor={inst.telefono} etiqueta="teléfono" />
                          </div>
                        ) : null}
                        {inst.sitio_web ? (
                          <a
                            href={normalizeUrl(inst.sitio_web)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[12px] text-ink-2 hover:text-naranja hover:underline transition-colors min-w-0 overflow-hidden"
                          >
                            <Globe size={10} strokeWidth={2} className="flex-shrink-0" />
                            <span className="truncate">{cleanUrl(inst.sitio_web)}</span>
                          </a>
                        ) : null}
                        {!inst.email && !inst.telefono && !inst.sitio_web && (
                          <span className="text-[11px] text-ink-light">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle text-center overflow-hidden">
                      <EstadoBadge estado={inst.activa ? 'ACTIVO' : 'INACTIVO'} texto={inst.activa ? 'Activa' : 'Inactiva'} />
                    </td>
                    <td className="px-4 py-3 align-middle overflow-hidden">
                      <div className="flex items-center justify-end gap-1">
                        <ActionIcon icon="editar" enabled onClick={() => setEditInst(inst)} tooltipActivo="Editar institución" tooltipDeshabilitado="" />
                        <ActionIcon icon="eliminar" enabled onClick={() => handleDeleteClick(inst)} tooltipActivo="Eliminar institución" tooltipDeshabilitado="" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* ═══════════════ PAGINACIÓN ═══════════════ */}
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

      {/* ═══════════════ MODALES ═══════════════ */}
      <InstitucionFormModal
        open={showForm}
        institucion={null}
        onClose={() => setShowForm(false)}
        onSaved={() => { loadInstituciones(); loadStats() }}
      />
      <InstitucionFormModal
        open={editInst !== null}
        institucion={editInst}
        onClose={() => setEditInst(null)}
        onSaved={() => { loadInstituciones(); loadStats() }}
      />
      <ConfirmModal
        isOpen={deleteInst !== null}
        titulo={deleteInfo?.hasConvenios ? 'No se puede eliminar' : '¿Eliminar esta institución?'}
        mensaje={deleteInfo?.hasConvenios
          ? 'Esta institución tiene convenios asociados. Primero elimina o reasigna los convenios vinculados para poder continuar.'
          : `Se eliminará la institución ${deleteInst?.nombre || ''}. Esta acción no se puede deshacer.`}
        confirmLabel={deleteInfo?.hasConvenios ? 'Entendido' : 'Eliminar institución'}
        cancelLabel="Cancelar"
        tono={deleteInfo?.hasConvenios ? 'primario' : 'peligro'}
        soloAceptar={Boolean(deleteInfo?.hasConvenios)}
        onConfirm={deleteInfo?.hasConvenios ? () => { setDeleteInst(null); setDeleteInfo(null) } : handleDelete}
        onCancel={() => { setDeleteInst(null); setDeleteInfo(null) }}
      >
        {deleteInst && !deleteInfo?.hasConvenios && (
          <div className="flex items-center gap-3 p-3 bg-[#F3F6FA] rounded-lg">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
              <Building2 size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">{deleteInst.nombre}</p>
              {deleteInst.sigla && (
                <p className="text-xs text-ink-muted">Sigla: {deleteInst.sigla}</p>
              )}
            </div>
          </div>
        )}
      </ConfirmModal>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   SUB-COMPONENTES
   ═══════════════════════════════════════════════════════════════ */

function Th({ children, className = '', style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <th className={`px-4 py-2.5 text-left text-[11px] font-semibold text-ink-muted uppercase tracking-wider whitespace-nowrap ${className}`} style={style}>
      {children}
    </th>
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

function EmptyInstituciones({
  hasFilters, onClear, onCreate,
}: {
  hasFilters: boolean
  onClear: () => void
  onCreate: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-bg-soft flex items-center justify-center mb-4">
        <Building2 size={24} className="text-ink-light" />
      </div>
      <h3 className="text-sm font-semibold text-ink">
        {hasFilters ? 'No hay resultados' : 'Aún no hay instituciones'}
      </h3>
      <p className="mt-1 text-sm text-ink-muted max-w-sm">
        {hasFilters
          ? 'Intenta ajustar los filtros para encontrar lo que buscas.'
          : 'Comienza registrando la primera institución contraparte.'}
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
        ) : (
          <button
            onClick={onCreate}
            className="inline-flex items-center gap-2 h-9 px-4 text-sm font-semibold rounded-btn bg-naranja text-white hover:bg-naranja-hover transition-colors"
          >
            <Plus size={14} strokeWidth={2.5} />
            Nueva institución
          </button>
        )}
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────
   MODAL: CREAR / EDITAR INSTITUCIÓN
   ───────────────────────────────────────────── */
function InstitucionFormModal({
  open, institucion, onClose, onSaved,
}: {
  open: boolean
  institucion: Institucion | null
  onClose: () => void
  onSaved: () => void
}) {
  const isEdit = institucion !== null
  const [form, setForm] = useState({
    nombre: '', sigla: '', descripcion: '', direccion: '',
    telefono: '', email: '', sitio_web: '', activa: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const operacion = useOperacion()
  const saving = operacion.ocupado
  const [showConfirm, setShowConfirm] = useState(false)

  useEffect(() => {
    if (open) {
      if (institucion) {
        setForm({
          nombre: institucion.nombre || '',
          sigla: institucion.sigla || '',
          descripcion: institucion.descripcion || '',
          direccion: institucion.direccion || '',
          telefono: institucion.telefono || '',
          email: institucion.email || '',
          sitio_web: institucion.sitio_web || '',
          activa: institucion.activa,
        })
      } else {
        setForm({
          nombre: '', sigla: '', descripcion: '', direccion: '',
          telefono: '', email: '', sitio_web: '', activa: true,
        })
      }
      setErrors({})
    }
  }, [open, institucion])

  const update = (field: string, value: string | boolean) => {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((e) => { const n = { ...e }; delete n[field]; return n })
  }

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!form.nombre.trim()) errs.nombre = 'El nombre es obligatorio'
    if (!form.sigla.trim()) errs.sigla = 'La sigla es obligatoria'
    if (!form.descripcion.trim()) errs.descripcion = 'La descripción es obligatoria'
    if (!form.direccion.trim()) errs.direccion = 'La dirección es obligatoria'
    if (!form.telefono.trim()) errs.telefono = 'El teléfono es obligatorio'
    if (!form.email.trim()) errs.email = 'El email es obligatorio'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Formato de correo inválido'
    if (!form.sitio_web.trim()) errs.sitio_web = 'El sitio web es obligatorio'
    else if (!/^https?:\/\/.+\..+/.test(form.sitio_web) && !/^[\w-]+(\.[\w-]+)+$/.test(form.sitio_web)) {
      errs.sitio_web = 'URL inválida (ej: https://ejemplo.com)'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleRequestSubmit = () => {
    if (!validate()) return
    setShowConfirm(true)
  }

  /** Errores del backend por campo, con etiqueta legible: "Nombre: ya existe". */
  const mensajeInstitucion = (err: unknown): string | null => {
    const data = (err as { response?: { data?: Record<string, string[]> | string } })?.response?.data
    if (!data || typeof data !== 'object') return null
    const fieldLabels: Record<string, string> = {
      nombre: 'Nombre', sigla: 'Sigla', descripcion: 'Descripción',
      direccion: 'Dirección', telefono: 'Teléfono', email: 'Email',
      sitio_web: 'Sitio web',
    }
    const parts = Object.entries(data)
      .filter(([key, val]) => key in fieldLabels && (Array.isArray(val) || typeof val === 'string'))
      .map(([key, val]) => `${fieldLabels[key]}: ${Array.isArray(val) ? val.join(', ') : String(val)}`)
    return parts.length > 0 ? parts.join(' · ') : null
  }

  const handleSubmit = () => {
    let sitioWeb = form.sitio_web.trim()
    if (sitioWeb && !/^https?:\/\//i.test(sitioWeb)) {
      sitioWeb = `https://${sitioWeb}`
    }
    const payload: Record<string, unknown> = {
      nombre: form.nombre.trim(),
      sigla: form.sigla.trim(),
      descripcion: form.descripcion.trim(),
      direccion: form.direccion.trim(),
      telefono: form.telefono.trim(),
      email: form.email.trim(),
      sitio_web: sitioWeb,
      activa: form.activa,
    }
    void operacion.ejecutar(
      () => (isEdit && institucion ? institucionesApi.update(institucion.id, payload) : institucionesApi.create(payload)),
      {
        procesando: { titulo: isEdit ? 'Guardando institución…' : 'Creando institución…' },
        exito: { titulo: isEdit ? 'Institución actualizada correctamente' : 'Institución creada correctamente' },
        alAceptar: () => { onClose(); onSaved() },
        traducirError: mensajeInstitucion,
      },
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Editar institución' : 'Nueva institución'}
      subtitle={isEdit ? institucion?.nombre : 'Registra una nueva institución contraparte.'}
      size="xl"
      footer={
        <>
          <button onClick={onClose} className={BOTON_CANCELAR}>
            Cancelar
          </button>
          <button onClick={handleRequestSubmit} disabled={saving} className={BOTON_PRINCIPAL}>
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6">
        <div className="space-y-4">
          <SeccionForm>Información general</SeccionForm>
          <CampoForm label="Nombre" requerido error={errors.nombre} icono={Building2}>
            <input
              value={form.nombre}
              onChange={(e) => update('nombre', e.target.value)}
              className={inputForm(errors.nombre)}
              placeholder="Ej: Universidad Nacional de Loja"
              maxLength={255}
            />
          </CampoForm>
          <CampoForm label="Sigla" requerido icono={Hash} ayuda={`${form.sigla.length}/10 caracteres`}>
            <input
              value={form.sigla}
              onChange={(e) => update('sigla', e.target.value.toUpperCase().slice(0, 10))}
              className={inputForm()}
              placeholder="Ej: UNL"
              maxLength={10}
            />
          </CampoForm>
          <CampoForm label="Descripción" requerido>
            <textarea
              value={form.descripcion}
              onChange={(e) => update('descripcion', e.target.value)}
              className={`${inputForm(undefined, { area: true })} resize-none`}
              placeholder="Descripción breve de la institución..."
              rows={3}
            />
          </CampoForm>
          <CampoForm label="Dirección" requerido icono={MapPin}>
            <input
              value={form.direccion}
              onChange={(e) => update('direccion', e.target.value)}
              className={inputForm()}
              placeholder="Dirección física"
              maxLength={255}
            />
          </CampoForm>
        </div>
        <div className="space-y-4">
          <SeccionForm>Contacto y estado</SeccionForm>
          <CampoForm label="Teléfono" requerido icono={Phone}>
            <input
              value={form.telefono}
              onChange={(e) => update('telefono', e.target.value)}
              className={inputForm()}
              placeholder="Ej: +593 7 258 1234"
              maxLength={20}
            />
          </CampoForm>
          <CampoForm label="Email" requerido error={errors.email} icono={Mail}>
            <input
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              className={inputForm(errors.email)}
              placeholder="contacto@ejemplo.com"
            />
          </CampoForm>
          <CampoForm label="Sitio web" requerido error={errors.sitio_web} icono={Globe}>
            <input
              value={form.sitio_web}
              onChange={(e) => update('sitio_web', e.target.value)}
              className={inputForm(errors.sitio_web)}
              placeholder="https://ejemplo.com"
            />
          </CampoForm>
          <div className="flex items-center justify-between gap-3 rounded-lg bg-[#F3F6FA] px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">Estado de la institución</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {form.activa ? 'Activa: disponible para asociar a convenios.' : 'Inactiva: no podrá usarse en nuevos convenios.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.activa}
              aria-label="Estado de la institución"
              onClick={() => update('activa', !form.activa)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${form.activa ? 'bg-emerald-600' : 'bg-line-strong'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${form.activa ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        </div>
      </div>
      <ConfirmModal
        isOpen={showConfirm}
        titulo={isEdit ? '¿Guardar cambios?' : '¿Crear institución?'}
        mensaje={isEdit ? 'Se actualizarán los datos de la institución. ¿Estás seguro?' : 'Se creará una nueva institución en el sistema. ¿Estás seguro?'}
        confirmLabel={isEdit ? 'Guardar cambios' : 'Crear institución'}
        onConfirm={() => { setShowConfirm(false); handleSubmit() }}
        onCancel={() => setShowConfirm(false)}
      />
      <OperationStatusModal operacion={operacion} />
    </Modal>
  )
}

/* ─────────────────────────────────────────────
   HELPERS
   ───────────────────────────────────────────── */
function normalizeUrl(url: string): string {
  if (!url) return '#'
  if (/^https?:\/\//i.test(url)) return url
  return `https://${url}`
}

function cleanUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}
