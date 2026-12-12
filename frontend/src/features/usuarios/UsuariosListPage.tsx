import { useEffect, useState, useCallback, useMemo } from 'react'
import { SkeletonTabla } from '@/components/ui/Skeleton'
import {
  Search, Plus, Users, Eye, EyeOff,
  ShieldCheck, Filter, RotateCcw,
  Shield,
  ChevronDown, X, User, Calendar, UserRound, Mail, IdCard, Phone, Lock, BookOpen,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { usuariosApi, carrerasApi } from '@/api/usuarios'
import { cuentasApi, primerErrorDeCampo } from '@/api/cuentas'
import { useAuthStore } from '@/store/authStore'
import { usePermissions } from '@/hooks/usePermissions'
import Modal from '@/components/ui/Modal'
import ConfirmModal from '@/components/ui/ConfirmModal'
import OperationStatusModal from '@/components/ui/OperationStatusModal'
import { useOperacion } from '@/hooks/useOperacion'
import EstadoBadge from '@/components/ui/EstadoBadge'
import { ROL_LABELS } from '@/lib/constants'
import type { Usuario, RolUsuario, Carrera } from '@/types/usuarios'
import { esCedulaValida } from '@/utils/cedula'
import Aviso from '@/components/ui/Aviso'
import Pildora from '@/components/ui/Pildora'
import ActionIcon from '@/components/ui/ActionIcon'
import Paginacion from '@/components/ui/Paginacion'
import BotonCopiar from '@/components/ui/BotonCopiar'
import BotonActualizar from '@/components/ui/BotonActualizar'
import Tendencia, { compararPeriodos, type DatosTendencia } from '@/components/ui/Tendencia'
import { CampoForm, SeccionForm, inputForm, BOTON_CANCELAR, BOTON_PRINCIPAL } from '@/components/ui/CampoForm'
import { Metrica, claseResumen } from '@/components/panel/Metricas'

const PAGE_SIZE_OPTIONS = [10, 20, 50]
const EMAIL_REGEX = /^(?!\.)(?!.*\.\.)[A-Za-z0-9._%+-]+[A-Za-z0-9%+-]@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/

const ROL_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Todos los roles' },
  { value: 'ADMIN', label: 'Administrador' },
  { value: 'COORDINADOR', label: 'Coordinador' },
  { value: 'DOCENTE', label: 'Docente' },
  { value: 'ESTUDIANTE', label: 'Estudiante' },
]

const ESTADO_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'ACTIVO', label: 'Activos' },
  { value: 'INACTIVO', label: 'Inactivos' },
]

interface Stats {
  total: number
  docentes: number
  estudiantes: number
  coordinadores: number
  inactivos: number
}

export default function UsuariosListPage() {
  const currentUser = useAuthStore((s) => s.user)
  const { isAdmin } = usePermissions()

  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [filterRol, setFilterRol] = useState('')
  const [filterActivo, setFilterActivo] = useState('')

  const [stats, setStats] = useState<Stats>({ total: 0, docentes: 0, estudiantes: 0, coordinadores: 0, inactivos: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [tendencias, setTendencias] = useState<Record<'total' | 'docentes' | 'estudiantes', DatosTendencia> | null>(null)

  const [carreras, setCarreras] = useState<Carrera[]>([])

  const [showCreate, setShowCreate] = useState(false)
  const [editUser, setEditUser] = useState<Usuario | null>(null)
  const [changePassUser, setChangePassUser] = useState<Usuario | null>(null)
  const [deleteUser, setDeleteUser] = useState<Usuario | null>(null)

  const filtersApplied = useMemo(
    () => ({ search, rol: filterRol, activo: filterActivo }),
    [search, filterRol, filterActivo],
  )

  /* ───── Stats (carga global, no afectada por paginación) ───── */
  const loadStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const count = async (params: Record<string, string>) => {
        const { data } = await usuariosApi.list({ ...params, page_size: '1' })
        return data.count
      }
      const [total, docentes, estudiantes, coordinadores, inactivos] = await Promise.all([
        count({}),
        count({ rol: 'DOCENTE' }),
        count({ rol: 'ESTUDIANTE' }),
        count({ rol: 'COORDINADOR' }),
        count({ activo: 'false' }),
      ])
      setStats({ total, docentes, estudiantes, coordinadores, inactivos })
      // Tendencias: se leen las fechas de registro de todos los usuarios (100 por página).
      const todos: Usuario[] = []
      for (let pagina = 1; todos.length < total; pagina++) {
        const { data } = await usuariosApi.list({ page: String(pagina), page_size: '100' })
        todos.push(...data.results)
        if (!data.results.length) break
      }
      const fechas = (filtro: (u: Usuario) => boolean) => todos.filter(filtro).map((u) => u.creado_en)
      setTendencias({
        total: compararPeriodos(fechas(() => true)),
        docentes: compararPeriodos(fechas((u) => u.rol === 'DOCENTE')),
        estudiantes: compararPeriodos(fechas((u) => u.rol === 'ESTUDIANTE')),
      })
    } catch {
      /* silencioso */
    } finally {
      setStatsLoading(false)
    }
  }, [])

  /* ───── Lista paginada ───── */
  const loadUsuarios = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {
        page: String(page),
        page_size: String(pageSize),
        ordering: 'rol',
      }
      if (search) params.search = search
      if (filterRol) params.rol = filterRol
      if (filterActivo) params.activo = filterActivo === 'ACTIVO' ? 'true' : 'false'

      const { data } = await usuariosApi.list(params)
      setUsuarios(data.results)
      setTotal(data.count)
    } catch {
      toast.error('Error al cargar los usuarios')
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, search, filterRol, filterActivo])

  useEffect(() => { loadUsuarios() }, [loadUsuarios])
  useEffect(() => { loadStats() }, [loadStats, filtersApplied])

  useEffect(() => {
    carrerasApi.list({ page_size: '100' }).then(({ data }) => setCarreras(data.results)).catch(() => {})
  }, [])

  const handleSearch = () => {
    setPage(1)
    setSearch(searchInput.trim())
  }
  const handleClear = () => {
    setSearchInput('')
    setSearch('')
    setFilterRol('')
    setFilterActivo('')
    setPage(1)
  }

  const hasActiveFilters = !!search || !!filterRol || !!filterActivo

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  const formatFechaCorta = (dateStr: string | null) => {
    if (!dateStr) return '—'
    const d = new Date(dateStr)
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`
  }

  if (!isAdmin()) {
    return (
      <div className="bg-white border border-line rounded-card p-16 text-center">
        <div className="w-14 h-14 rounded-2xl bg-bg-soft mx-auto flex items-center justify-center mb-4">
          <Shield size={28} className="text-ink-light" />
        </div>
        <p className="text-base font-semibold text-ink">Acceso restringido</p>
        <p className="text-sm text-ink-muted mt-1 max-w-sm mx-auto">
          Solo los administradores pueden gestionar usuarios del sistema.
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
            Gestión de Usuarios
          </h1>
          {!statsLoading && (
            <span className="inline-flex items-center px-2 py-0.5 text-2xs font-semibold rounded-full bg-naranja-suave text-naranja-hover">
              {stats.total} en total
            </span>
          )}
        </div>
        <p className="text-sm text-ink-muted max-w-xl">
          Administra los usuarios, roles y accesos registrados en el sistema de vinculación.
        </p>
      </div>
        <BotonActualizar onActualizar={() => Promise.all([loadUsuarios(), loadStats()])} mensaje="Lista de usuarios actualizada" />
      </div>

      {/* ═══════════════ STATS ═══════════════ */}
      <div className={claseResumen}>
        <Metrica value={stats.total} label="Usuarios totales" icon={IconoGrupo} loading={statsLoading} extra={tendencias && <Tendencia datos={tendencias.total} />} />
        <Metrica value={stats.docentes} label="Docentes" icon={IconoDocente} loading={statsLoading} extra={tendencias && <Tendencia datos={tendencias.docentes} />} />
        <Metrica value={stats.estudiantes} label="Estudiantes" icon={IconoEstudiante} loading={statsLoading} extra={tendencias && <Tendencia datos={tendencias.estudiantes} />} />
        <Metrica value={stats.inactivos} label="Usuarios inactivos" icon={IconoPersonaBaja} loading={statsLoading} />
      </div>

      {/* ═══════════════ FILTROS ═══════════════ */}
      <div className="bg-white border border-line rounded-card shadow-xs">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-line">
          <Filter size={14} className="text-ink-muted" />
          <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider">Filtros</h3>
          {hasActiveFilters && (
            <span className="inline-flex items-center px-1.5 py-0.5 text-2xs font-bold rounded-full bg-emerald-100 text-emerald-700">
              {[search, filterRol, filterActivo].filter(Boolean).length} activos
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
                  placeholder="Buscar por nombre, correo, cédula o código..."
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <label className="block text-xs font-medium text-ink-muted mb-1.5">Rol</label>
              <SelectInput
                value={filterRol}
                onChange={(v) => { setFilterRol(v); setPage(1) }}
                options={ROL_FILTERS}
                placeholder="Todos los roles"
              />
            </div>
            <div className="w-full sm:w-44">
              <label className="block text-xs font-medium text-ink-muted mb-1.5">Estado</label>
              <SelectInput
                value={filterActivo}
                onChange={(v) => { setFilterActivo(v); setPage(1) }}
                options={ESTADO_FILTERS}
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
        {/* Toolbar de la tabla */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-5 py-3 border-b border-line">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-semibold text-ink">Listado de usuarios</h3>
            {!loading && (
              <span className="text-xs text-ink-muted">
                {from}–{to} de {total}
              </span>
            )}
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center justify-center gap-2 h-8 px-3 text-[13px] font-semibold rounded-btn bg-naranja text-white hover:bg-naranja-hover shadow-sm shadow-emerald-600/20 btn-glow transition-all"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span className="hidden sm:inline">Nuevo usuario</span>
            <span className="sm:hidden">Nuevo</span>
          </button>
        </div>

        {loading ? (
          <SkeletonTabla filas={pageSize} columnas={6} altoFila={64} etiqueta="Cargando usuarios…" />
        ) : usuarios.length === 0 ? (
          <EmptyUsers hasFilters={hasActiveFilters} onClear={handleClear} onCreate={() => setShowCreate(true)} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <Th>Usuario</Th>
                  <Th>Cédula</Th>
                  <Th className="text-center">Rol</Th>
                  <Th className="text-center">Estado</Th>
                  <Th className="text-center">Registro</Th>
                  <Th className="text-right">Acciones</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {usuarios.map((u) => {
                  const initials = `${(u.user_first_name?.[0] || '')}${(u.user_last_name?.[0] || '')}`.toUpperCase() || '?'
                  const isSelf = u.id === currentUser?.id
                  return (
                    <tr
                      key={u.id}
                      className="group hover:bg-emerald-50/40 transition-colors duration-150"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 bg-slate-100 text-slate-600">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-ink truncate text-[13.5px]">
                              {u.user_first_name || u.user_last_name ? `${u.user_first_name || ''} ${u.user_last_name || ''}`.trim() : (u.user_username || u.user_email || 'Sin nombre')}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted min-w-0" title={u.user_email}>
                              <span className="shrink-0 text-naranja"><Mail size={10} strokeWidth={2} /></span>
                              <span className="truncate w-[205px]">{u.user_email}</span>
                              {u.user_email && <BotonCopiar valor={u.user_email} etiqueta="correo" />}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-[86px] text-[13px] text-ink tabular-nums">
                            {u.documento_identidad || '—'}
                          </span>
                          {u.documento_identidad && <BotonCopiar valor={u.documento_identidad} etiqueta="cédula" />}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Pildora icono={User} ancho="w-[108px]">{ROL_LABELS[u.rol] || u.rol}</Pildora>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <EstadoBadge estado={u.activo ? 'ACTIVO' : 'INACTIVO'} />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Pildora icono={Calendar} ancho="w-[92px]">{formatFechaCorta(u.creado_en)}</Pildora>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <ActionIcon
                            icon="ver"
                            enabled={true}
                            onClick={() => setEditUser(u)}
                            tooltipActivo="Editar usuario"
                            tooltipDeshabilitado=""
                          />
                          <ActionIcon
                            icon="clave"
                            enabled={true}
                            onClick={() => setChangePassUser(u)}
                            tooltipActivo="Cambiar contraseña"
                            tooltipDeshabilitado=""
                          />
                          <ActionIcon
                            icon="eliminar"
                            enabled={!isSelf}
                            onClick={() => {
                              if (isSelf) {
                                toast.error('No puedes eliminar tu propia cuenta')
                                return
                              }
                              setDeleteUser(u)
                            }}
                            tooltipActivo="Eliminar usuario"
                            tooltipDeshabilitado="No puedes eliminar tu propia cuenta"
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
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

      {/* MODALES */}
      <CreateUserModal open={showCreate} onClose={() => setShowCreate(false)} carreras={carreras} onCreated={() => { loadUsuarios(); loadStats() }} />
      <EditUserModal user={editUser} onClose={() => setEditUser(null)} carreras={carreras} onSaved={() => { loadUsuarios(); loadStats() }} />
      <ChangePasswordModal user={changePassUser} onClose={() => setChangePassUser(null)} />
      <DeleteUserModal user={deleteUser} onClose={() => setDeleteUser(null)} onDeleted={() => { loadUsuarios(); loadStats() }} />
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   SUB-COMPONENTES
   ═══════════════════════════════════════════════════════════════ */

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={`px-4 py-2.5 text-left text-[11px] font-semibold text-ink uppercase tracking-wider ${className}`}>
      {children}
    </th>
  )
}


type IconoAccion = (props: { size?: number }) => React.ReactElement

/* Iconos de contorno para las tarjetas de resumen: persona en trazo fino con un
   distintivo abajo a la derecha que indica el grupo (birrete, libro, cruz). */
const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const IconoGrupo: IconoAccion = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...trazo}>
    <circle cx="9" cy="7.5" r="4" />
    <path d="M2 21a7 7 0 0 1 14 0" />
    <path d="M15.5 3.7a4 4 0 0 1 0 7.6" />
    <path d="M18.5 14.2A7 7 0 0 1 22 20.5" />
  </svg>
)
const IconoDocente: IconoAccion = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...trazo}>
    <circle cx="10" cy="7.5" r="4" />
    <path d="M3 21a7 7 0 0 1 9.5-6.5" />
    <path d="M18 13.2l5 2.5-5 2.5-5-2.5z" fill="currentColor" />
    <path d="M15 17.4v2c0 .9 1.3 1.6 3 1.6s3-.7 3-1.6v-2" />
  </svg>
)
const IconoEstudiante: IconoAccion = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...trazo}>
    <circle cx="10" cy="7.5" r="4" />
    <path d="M3 21a7 7 0 0 1 9.5-6.5" />
    <path d="M14 15.5h2.6a1.6 1.6 0 0 1 1.4 1.4v4.6a1.4 1.4 0 0 0-1.4-1.2H14z" fill="currentColor" />
    <path d="M22.5 15.5h-2.6a1.6 1.6 0 0 0-1.4 1.4v4.6a1.4 1.4 0 0 1 1.4-1.2h2.6z" fill="currentColor" />
  </svg>
)
const IconoPersonaBaja: IconoAccion = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...trazo}>
    <circle cx="10" cy="7.5" r="4" />
    <path d="M3 21a7 7 0 0 1 9.5-6.5" />
    <path d="M15.5 15.5l5 5M20.5 15.5l-5 5" strokeWidth={2.2} />
  </svg>
)

function SelectInput({
  value,
  onChange,
  options,
  placeholder,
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

function EmptyUsers({ hasFilters, onClear, onCreate }: { hasFilters: boolean; onClear: () => void; onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-bg-soft flex items-center justify-center mb-4">
        <Users size={24} className="text-ink-light" />
      </div>
      <h3 className="text-sm font-semibold text-ink">
        {hasFilters ? 'No hay resultados' : 'Aún no hay usuarios'}
      </h3>
      <p className="mt-1 text-sm text-ink-muted max-w-sm">
        {hasFilters
          ? 'Intenta ajustar los filtros para encontrar lo que buscas.'
          : 'Comienza creando el primer usuario del sistema.'}
      </p>
      <div className="mt-5 flex items-center gap-2">
        {hasFilters ? (
          <button
            onClick={onClear}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-btn border border-line bg-white text-ink hover:bg-bg-soft transition-colors"
          >
            <X size={14} />
            Limpiar filtros
          </button>
        ) : (
          <button
            onClick={onCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-btn bg-naranja text-white hover:bg-naranja-hover transition-colors"
          >
            <Plus size={14} strokeWidth={2.5} />
            Nuevo usuario
          </button>
        )}
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────
   MODAL: CREAR USUARIO
   ───────────────────────────────────────────── */
function CreateUserModal({ open, onClose, carreras, onCreated }: { open: boolean; onClose: () => void; carreras: Carrera[]; onCreated: () => void }) {
  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '',
    documento_identidad: '', carrera_id: '', rol: '' as RolUsuario | '',
    telefono: '', password: '', password2: '',
  })
  const [showPass, setShowPass] = useState(false)
  const [showPass2, setShowPass2] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const operacion = useOperacion()
  const saving = operacion.ocupado
  const [showConfirm, setShowConfirm] = useState(false)

  const update = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((e) => { const n = { ...e }; delete n[field]; return n })
  }

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!form.first_name.trim()) errs.first_name = 'Los nombres son obligatorios'
    if (!form.last_name.trim()) errs.last_name = 'Los apellidos son obligatorios'
    if (!form.email.trim()) errs.email = 'El correo es obligatorio'
    else if (!EMAIL_REGEX.test(form.email)) errs.email = 'Formato de correo inválido (ejemplo: usuario@dominio.com)'
    if (!form.rol) errs.rol = 'Selecciona un rol'
    if (form.documento_identidad && !esCedulaValida(form.documento_identidad)) {
      errs.documento_identidad = 'La cédula no es válida. Revisa los 10 dígitos.'
    }
    if (!form.password) errs.password = 'La contraseña es obligatoria'
    else if (form.password.length < 8) errs.password = 'Mínimo 8 caracteres'
    if (form.password !== form.password2) errs.password2 = 'Las contraseñas no coinciden'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleRequestSubmit = () => {
    if (!validate()) return
    setShowConfirm(true)
  }

  const handleSubmit = () => {
    void operacion.ejecutar(
      async () => {
        // 1) La cuenta (credenciales y rol) se crea en auth-service
        const datosCuenta = {
          username: form.email.trim().toLowerCase(),
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim(),
          documento_identidad: form.documento_identidad.trim(),
          rol: form.rol,
        }
        const { data } = await cuentasApi.create({ ...datosCuenta, password: form.password })
        // 2) El perfil académico se crea en la API principal; si falla, se completa en su primer inicio de sesión.
        try {
          await usuariosApi.sincronizar({
            ...datosCuenta,
            sub: String(data.data.id),
            carrera_id: form.carrera_id ? Number(form.carrera_id) : null,
            telefono: form.telefono || undefined,
          })
          return { perfilCompleto: true }
        } catch {
          return { perfilCompleto: false }
        }
      },
      {
        procesando: { titulo: 'Creando usuario…', descripcion: 'Creamos la cuenta de acceso y el perfil académico.' },
        exito: ({ perfilCompleto }) => (perfilCompleto
          ? { titulo: 'Usuario creado correctamente', descripcion: 'Ya puede iniciar sesión con su correo institucional.' }
          : {
            titulo: 'Usuario creado con datos pendientes',
            descripcion: 'La cuenta se creó; el perfil académico se completará en su primer inicio de sesión.',
            variante: 'advertencia',
          }),
        alAceptar: () => {
          setForm({ first_name: '', last_name: '', email: '', documento_identidad: '', carrera_id: '', rol: '', telefono: '', password: '', password2: '' })
          onClose()
          onCreated()
        },
        traducirError: primerErrorDeCampo,
      },
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nuevo usuario"
      subtitle="Completa los datos para registrar un usuario en el sistema."
      size="xl"
      footer={
        <>
          <button onClick={onClose} className={BOTON_CANCELAR}>Cancelar</button>
          <button onClick={handleRequestSubmit} disabled={saving || Boolean(form.documento_identidad && !esCedulaValida(form.documento_identidad))} className={BOTON_PRINCIPAL}>
            {saving ? 'Creando...' : 'Crear usuario'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6">
        <div className="space-y-4">
          <SeccionForm>Información personal</SeccionForm>
          <div className="grid grid-cols-2 gap-3">
            <CampoForm label="Nombres" requerido error={errors.first_name} icono={UserRound}>
              <input value={form.first_name} onChange={(e) => update('first_name', e.target.value)} className={inputForm(errors.first_name)} placeholder="Nombres" />
            </CampoForm>
            <CampoForm label="Apellidos" requerido error={errors.last_name} icono={UserRound}>
              <input value={form.last_name} onChange={(e) => update('last_name', e.target.value)} className={inputForm(errors.last_name)} placeholder="Apellidos" />
            </CampoForm>
          </div>
          <CampoForm label="Correo electrónico" requerido error={errors.email} icono={Mail}>
            <input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} className={inputForm(errors.email)} placeholder="correo@unl.edu.ec" />
          </CampoForm>
          <div className="grid grid-cols-2 gap-3">
            <CampoForm label="Cédula" error={errors.documento_identidad} icono={IdCard}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={form.documento_identidad}
                onChange={(e) => update('documento_identidad', e.target.value.replace(/\D/g, '').slice(0, 10))}
                onBlur={() => {
                  if (form.documento_identidad && !esCedulaValida(form.documento_identidad)) {
                    setErrors((e) => ({ ...e, documento_identidad: 'La cédula no es válida. Revisa los 10 dígitos.' }))
                  }
                }}
                className={inputForm(errors.documento_identidad)}
                placeholder="1234567890"
              />
            </CampoForm>
            <CampoForm label="Teléfono" icono={Phone}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={form.telefono}
                onChange={(e) => update('telefono', e.target.value.replace(/\D/g, '').slice(0, 10))}
                className={inputForm()}
                placeholder="0991234567"
              />
            </CampoForm>
          </div>
        </div>
        <div className="space-y-4">
          <SeccionForm>Rol y acceso</SeccionForm>
          <CampoForm label="Rol" requerido error={errors.rol} icono={ShieldCheck} select>
            <select value={form.rol} onChange={(e) => update('rol', e.target.value)} className={inputForm(errors.rol, true)}>
              <option value="">Seleccionar rol...</option>
              <option value="ADMIN">Administrador</option>
              <option value="COORDINADOR">Coordinador</option>
              <option value="DOCENTE">Docente</option>
              <option value="ESTUDIANTE">Estudiante</option>
            </select>
          </CampoForm>
          <CampoForm label="Carrera" icono={BookOpen} select>
            <select value={form.carrera_id} onChange={(e) => update('carrera_id', e.target.value)} className={inputForm(undefined, true)}>
              <option value="">Seleccionar carrera...</option>
              {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </CampoForm>
          <CampoForm label="Contraseña" requerido error={errors.password} icono={Lock}>
            <input autoComplete="new-password" type={showPass ? 'text' : 'password'} value={form.password} onChange={(e) => update('password', e.target.value)} className={`${inputForm(errors.password)} pr-10`} placeholder="Mínimo 8 caracteres" />
            <button type="button" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-light hover:text-ink transition-colors">
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </CampoForm>
          <CampoForm label="Confirmar contraseña" requerido error={errors.password2} icono={Lock}>
            <input autoComplete="new-password" type={showPass2 ? 'text' : 'password'} value={form.password2} onChange={(e) => update('password2', e.target.value)} className={`${inputForm(errors.password2)} pr-10`} placeholder="Repite la contraseña" />
            <button type="button" onClick={() => setShowPass2(!showPass2)} aria-label={showPass2 ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-light hover:text-ink transition-colors">
              {showPass2 ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </CampoForm>
        </div>
      </div>
      <ConfirmModal
        isOpen={showConfirm}
        titulo="¿Crear usuario?"
        mensaje="Se creará un nuevo usuario en el sistema. ¿Estás seguro?"
        confirmLabel="Crear usuario"
        onConfirm={() => { setShowConfirm(false); handleSubmit() }}
        onCancel={() => setShowConfirm(false)}
      />
      <OperationStatusModal operacion={operacion} />
    </Modal>
  )
}

/* ─────────────────────────────────────────────
   MODAL: EDITAR USUARIO
   ───────────────────────────────────────────── */
function EditUserModal({ user, onClose, carreras, onSaved }: { user: Usuario | null; onClose: () => void; carreras: Carrera[]; onSaved: () => void }) {
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', telefono: '', documento_identidad: '', carrera_id: '', rol: '' as RolUsuario | '', activo: true })
  const operacion = useOperacion()
  const saving = operacion.ocupado
  const [showConfirm, setShowConfirm] = useState(false)

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.user_first_name || '',
        last_name: user.user_last_name || '',
        email: user.user_email || '',
        telefono: user.telefono || '',
        documento_identidad: user.documento_identidad || '',
        carrera_id: user.carrera ? String(user.carrera.id) : '',
        rol: user.rol,
        activo: user.activo,
      })
    }
  }, [user])

  const update = (field: string, value: string | boolean) => setForm((f) => ({ ...f, [field]: value }))

  const handleRequestSubmit = () => {
    if (!user) return
    if (form.documento_identidad && !esCedulaValida(form.documento_identidad)) {
      toast.error('La cédula no es válida. Revisa los 10 dígitos.')
      return
    }
    setShowConfirm(true)
  }

  const handleSubmit = () => {
    if (!user) return
    void operacion.ejecutar(
      async () => {
        const carrera_id = form.carrera_id ? Number(form.carrera_id) : null
        if (user.auth_uid) {
          // Identidad, rol y estado viven en auth-service; luego se refleja en el perfil local.
          const cuenta = {
            first_name: form.first_name,
            last_name: form.last_name,
            email: form.email,
            documento_identidad: form.documento_identidad,
            rol: form.rol as RolUsuario,
          }
          await cuentasApi.update(user.auth_uid, { ...cuenta, is_active: form.activo })
          await usuariosApi.sincronizar({
            ...cuenta, sub: user.auth_uid, username: user.user_username, activo: form.activo,
            carrera_id, telefono: form.telefono,
          })
        } else {
          await usuariosApi.update(user.id, { telefono: form.telefono || undefined, carrera_id })
        }
      },
      {
        procesando: { titulo: 'Guardando cambios del usuario…' },
        exito: { titulo: 'Usuario actualizado correctamente' },
        alAceptar: () => { onClose(); onSaved() },
        traducirError: primerErrorDeCampo,
      },
    )
  }


  return (
    <Modal
      open={user !== null}
      onClose={onClose}
      title="Editar usuario"
      subtitle={user ? `${user.user_first_name} ${user.user_last_name}` : ''}
      size="xl"
      footer={
        <>
          <button onClick={onClose} className={BOTON_CANCELAR}>Cancelar</button>
          <button onClick={handleRequestSubmit} disabled={saving || Boolean(form.documento_identidad && !esCedulaValida(form.documento_identidad))} className={BOTON_PRINCIPAL}>
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      {user && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6">
            <div className="space-y-4">
              <SeccionForm>Información personal</SeccionForm>
              <div className="grid grid-cols-2 gap-3">
                <CampoForm label="Nombres" requerido icono={UserRound}>
                  <input value={form.first_name} onChange={(e) => update('first_name', e.target.value)} className={inputForm()} />
                </CampoForm>
                <CampoForm label="Apellidos" requerido icono={UserRound}>
                  <input value={form.last_name} onChange={(e) => update('last_name', e.target.value)} className={inputForm()} />
                </CampoForm>
              </div>
              <CampoForm label="Correo electrónico" requerido icono={Mail}>
                <input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} className={inputForm()} />
              </CampoForm>
              <div className="grid grid-cols-2 gap-3">
                <CampoForm label="Cédula" icono={IdCard} error={form.documento_identidad && !esCedulaValida(form.documento_identidad) ? 'La cédula no es válida. Revisa los 10 dígitos.' : undefined}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.documento_identidad}
                    onChange={(e) => update('documento_identidad', e.target.value.replace(/\D/g, '').slice(0, 10))}
                    onBlur={() => {
                      if (form.documento_identidad && !esCedulaValida(form.documento_identidad)) {
                        toast.error('La cédula no es válida. Revisa los 10 dígitos.')
                      }
                    }}
                    className={inputForm(form.documento_identidad && !esCedulaValida(form.documento_identidad) ? 'error' : undefined)}
                    placeholder="1234567890"
                  />
                </CampoForm>
                <CampoForm label="Teléfono" icono={Phone}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.telefono}
                    onChange={(e) => update('telefono', e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className={inputForm()}
                    placeholder="0991234567"
                  />
                </CampoForm>
              </div>
              <CampoForm label="Carrera" icono={BookOpen} select>
                <select value={form.carrera_id} onChange={(e) => update('carrera_id', e.target.value)} className={inputForm(undefined, true)}>
                  <option value="">Seleccionar carrera...</option>
                  {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </CampoForm>
            </div>
            <div className="space-y-4">
              <SeccionForm>Rol y acceso</SeccionForm>
              <CampoForm label="Rol" requerido icono={ShieldCheck} select>
                <select
                  value={form.rol}
                  onChange={(e) => update('rol', e.target.value)}
                  className={inputForm(undefined, true)}
                  disabled={!user?.auth_uid}
                  title={user?.auth_uid ? undefined : 'Aún no inicia sesión en el nuevo sistema de acceso'}
                >
                  <option value="ADMIN">Administrador</option>
                  <option value="COORDINADOR">Coordinador</option>
                  <option value="DOCENTE">Docente</option>
                  <option value="ESTUDIANTE">Estudiante</option>
                </select>
              </CampoForm>
              {form.rol && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-ink-muted">Vista previa:</span>
                  <Pildora icono={User} ancho="w-[108px]">{ROL_LABELS[form.rol] || form.rol}</Pildora>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 rounded-lg bg-[#F3F6FA] px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink">Estado de la cuenta</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{form.activo ? 'Activo: puede iniciar sesión.' : 'Inactivo: no podrá iniciar sesión.'}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.activo}
                  aria-label="Estado de la cuenta"
                  onClick={() => update('activo', !form.activo)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${form.activo ? 'bg-emerald-600' : 'bg-line-strong'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${form.activo ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <Aviso variante="info" titulo="Cambio de rol">
                El usuario deberá cerrar sesión y volver a ingresar para que los cambios de rol tomen efecto.
              </Aviso>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        isOpen={showConfirm}
        titulo="¿Guardar cambios?"
        mensaje="Se actualizarán los datos del usuario. ¿Estás seguro?"
        confirmLabel="Guardar cambios"
        onConfirm={() => { setShowConfirm(false); handleSubmit() }}
        onCancel={() => setShowConfirm(false)}
      />
      <OperationStatusModal operacion={operacion} />
    </Modal>
  )
}

/* ─────────────────────────────────────────────
   MODAL: CAMBIAR CONTRASEÑA
   ───────────────────────────────────────────── */
function ChangePasswordModal({ user, onClose }: { user: Usuario | null; onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [showPass2, setShowPass2] = useState(false)
  const operacion = useOperacion()
  const saving = operacion.ocupado
  const [showConfirm, setShowConfirm] = useState(false)

  const strength = getPasswordStrength(password)
  const hasError = password.length > 0 && password.length < 8
  const hasMismatch = password2.length > 0 && password !== password2

  const handleRequestSubmit = () => {
    if (!user || password.length < 8 || password !== password2) return
    setShowConfirm(true)
  }

  const handleSubmit = () => {
    if (!user || password.length < 8 || password !== password2) return
    void operacion.ejecutar(
      async () => {
        if (!user.auth_uid) throw new Error('Este usuario aún no inicia sesión en el nuevo sistema de acceso.')
        await cuentasApi.cambiarContrasena(user.auth_uid, { password, password2 })
      },
      {
        procesando: { titulo: 'Cambiando contraseña…' },
        exito: { titulo: 'Contraseña actualizada', descripcion: 'Se cerraron las sesiones abiertas del usuario.' },
        alAceptar: () => { setPassword(''); setPassword2(''); onClose() },
        traducirError: primerErrorDeCampo,
      },
    )
  }


  return (
    <Modal
      open={user !== null}
      onClose={() => { setPassword(''); setPassword2(''); onClose() }}
      title="Cambiar contraseña"
      subtitle={user ? `${user.user_first_name} ${user.user_last_name}` : ''}
      size="md"
      footer={
        <>
          <button onClick={() => { setPassword(''); setPassword2(''); onClose() }} className={BOTON_CANCELAR}>Cancelar</button>
          <button onClick={handleRequestSubmit} disabled={saving || password.length < 8 || password !== password2} className={BOTON_PRINCIPAL}>
            {saving ? 'Cambiando...' : 'Cambiar contraseña'}
          </button>
        </>
      }
    >
      {user && (
        <div className="space-y-4">
          <div>
            <CampoForm label="Nueva contraseña" requerido icono={Lock} error={hasError ? 'La contraseña debe tener mínimo 8 caracteres' : undefined}>
              <input autoComplete="new-password" type={showPass ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputForm(hasError ? 'error' : undefined)} pr-10`} placeholder="Mínimo 8 caracteres" />
              <button type="button" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-light hover:text-ink transition-colors">
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </CampoForm>
            {password.length > 0 && (
              <div className="mt-2 flex items-center gap-3">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#EEF1F5]">
                  <div className={`h-full transition-all ${strength.color}`} style={{ width: strength.percent }} />
                </div>
                <p className="w-14 text-right text-xs text-ink-muted">{strength.label}</p>
              </div>
            )}
          </div>
          <CampoForm label="Confirmar nueva contraseña" requerido icono={Lock} error={hasMismatch ? 'Las contraseñas no coinciden' : undefined}>
            <input autoComplete="new-password" type={showPass2 ? 'text' : 'password'} value={password2} onChange={(e) => setPassword2(e.target.value)} className={`${inputForm(hasMismatch ? 'error' : undefined)} pr-10`} placeholder="Repite la contraseña" />
            <button type="button" onClick={() => setShowPass2(!showPass2)} aria-label={showPass2 ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-light hover:text-ink transition-colors">
              {showPass2 ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </CampoForm>
        </div>
      )}
      <ConfirmModal
        isOpen={showConfirm}
        titulo="¿Cambiar contraseña?"
        mensaje="Se actualizará la contraseña del usuario. ¿Estás seguro?"
        confirmLabel="Cambiar contraseña"
        onConfirm={() => { setShowConfirm(false); handleSubmit() }}
        onCancel={() => setShowConfirm(false)}
      />
      <OperationStatusModal operacion={operacion} />
    </Modal>
  )
}

/* ─────────────────────────────────────────────
   MODAL: ELIMINAR USUARIO
   ───────────────────────────────────────────── */
function DeleteUserModal({ user, onClose, onDeleted }: { user: Usuario | null; onClose: () => void; onDeleted: () => void }) {
  const handleDelete = async () => {
    if (!user) return
    try {
      // Desactiva el acceso en auth-service y el perfil en la API principal
      if (user.auth_uid) await cuentasApi.update(user.auth_uid, { is_active: false })
      await usuariosApi.delete(user.id)
      toast.success('Usuario desactivado')
      onClose()
      onDeleted()
    } catch {
      toast.error('No se pudo eliminar el usuario')
    }
  }

  return (
    <ConfirmModal
      isOpen={user !== null}
      titulo="¿Eliminar usuario?"
      mensaje={`Se eliminará el usuario ${user?.user_first_name || ''} ${user?.user_last_name || ''} (${user?.user_email || ''}). Esta acción no se puede deshacer.`}
      tono="peligro"
      confirmLabel="Eliminar usuario"
      onConfirm={handleDelete}
      onCancel={onClose}
    />
  )
}

/* ─────────────────────────────────────────────
   HELPERS
   ───────────────────────────────────────────── */
function getPasswordStrength(pw: string): { label: string; percent: string; color: string } {
  if (pw.length === 0) return { label: '', percent: '0%', color: '' }
  if (pw.length < 5) return { label: 'Débil', percent: '25%', color: 'bg-rose-500' }
  if (pw.length < 8) return { label: 'Regular', percent: '50%', color: 'bg-amber-500' }
  const hasUpper = /[A-Z]/.test(pw)
  const hasNumber = /\d/.test(pw)
  const hasSymbol = /[^A-Za-z0-9]/.test(pw)
  if (hasUpper && hasNumber && hasSymbol) return { label: 'Fuerte', percent: '100%', color: 'bg-emerald-600' }
  if (hasUpper || hasNumber) return { label: 'Buena', percent: '75%', color: 'bg-emerald-500' }
  return { label: 'Regular', percent: '50%', color: 'bg-amber-500' }
}
