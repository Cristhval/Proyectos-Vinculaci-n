import { useCallback, useEffect, useMemo, useState } from 'react'
import { FolderKanban, Handshake, Users, UserPlus } from 'lucide-react'
import { format, startOfMonth, subMonths } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '@/store/authStore'
import { ROL_LABELS, ESTADO_PROYECTO_LABELS } from '@/lib/constants'
import { TONO_ESTADO_PROYECTO, estiloDe } from '@/lib/estados'
import { Bienvenida, PanelIndicadores, type Indicador } from '@/components/panel/Indicadores'
import { Vacio } from '@/components/panel/Bloques'
import BotonActualizar from '@/components/ui/BotonActualizar'
import { proyectosApi } from '@/api/proyectos'
import { conveniosApi } from '@/api/convenios'
import { usuariosApi } from '@/api/usuarios'
import { solicitudesApi } from '@/api/solicitudes'
import { auditoriaApi } from '@/api/auditoria'
import { alertasApi } from '@/api/seguimiento'
import { reportesApi } from '@/api/reportes'
import type { Auditoria } from '@/types/auditoria'
import type { Alerta } from '@/types/seguimiento'
import { COLOR, DonaEstados, GraficoArea, GraficoColumnas, Segmentos, TarjetaPanel } from './components/PanelGraficos'
import { ListaActividadPanel, ListaAlertasPanel } from './components/ListasPanel'

/** Color de cada estado de proyecto en la dona: el mismo punto de la paleta única de estados. */
const colorEstado = (estado: string) => estiloDe(TONO_ESTADO_PROYECTO, estado).hex

const ROLES = ['ADMIN', 'COORDINADOR', 'DOCENTE', 'ESTUDIANTE'] as const
const COLOR_ROL = [COLOR.marino, COLOR.marino2, COLOR.marinoSuave, COLOR.naranja]

type PaginaFechas = { results: { creado_en?: string | null }[]; next?: string | null }

/** Fechas de registro de los últimos 12 meses (páginas de 100, de la más reciente a la más antigua). */
async function fechasUltimoAnio(pedir: (pagina: number) => Promise<PaginaFechas>) {
  const limite = startOfMonth(subMonths(new Date(), 11)).getTime()
  const fechas: string[] = []
  for (let pagina = 1; pagina <= 10; pagina++) {
    const { results, next } = await pedir(pagina)
    let fuera = false
    for (const r of results) {
      if (!r.creado_en) continue
      if (new Date(r.creado_en).getTime() < limite) { fuera = true; break }
      fechas.push(r.creado_en)
    }
    if (fuera || !next) break
  }
  return fechas
}

/** Cuenta cuántas fechas caen en cada uno de los últimos `meses` meses. */
function porMes(fechas: string[], meses: number) {
  const inicio = startOfMonth(subMonths(new Date(), meses - 1))
  const cubetas = Array.from({ length: meses }, () => 0)
  for (const f of fechas) {
    const d = new Date(f)
    const i = (d.getFullYear() - inicio.getFullYear()) * 12 + d.getMonth() - inicio.getMonth()
    if (i >= 0 && i < meses) cubetas[i] = (cubetas[i] ?? 0) + 1
  }
  return cubetas
}

export default function AdminDashboard() {
  const user = useAuthStore((state) => state.user)
  const nombre = user ? `${user.user_first_name} ${user.user_last_name}`.trim() || user.user_username : 'Administrador'

  const [totalProyectos, setTotalProyectos] = useState<number | null>(null)
  const [totalConvenios, setTotalConvenios] = useState<number | null>(null)
  const [totalUsuarios, setTotalUsuarios] = useState<number | null>(null)
  const [solicitudes, setSolicitudes] = useState<number | null>(null)
  const [actividad, setActividad] = useState<Auditoria[] | null>(null)
  const [alertas, setAlertas] = useState<Alerta[] | null>(null)
  const [estados, setEstados] = useState<{ estado: string; total: number }[] | null>(null)
  const [roles, setRoles] = useState<number[] | null>(null)
  const [registros, setRegistros] = useState<{ proyectos: string[]; usuarios: string[] } | null>(null)
  const [meses, setMeses] = useState<6 | 12>(6)

  const cargar = useCallback(async () => {
    await Promise.allSettled([
      proyectosApi.list({ page_size: '1' }).then((r) => setTotalProyectos(r.data.count)),
      conveniosApi.list({ page_size: '1' }).then((r) => setTotalConvenios(r.data.count)),
      usuariosApi.list({ page_size: '1' }).then((r) => setTotalUsuarios(r.data.count)),
      solicitudesApi.contador().then((r) => setSolicitudes(r.data.data.pendientes)),
      auditoriaApi.list({ page_size: '5', ordering: '-creado_en' })
        .then((r) => setActividad(r.data.results))
        .catch(() => setActividad([])),
      alertasApi.list({ estado: 'PENDIENTE', page_size: '5', ordering: '-creado_en' })
        .then((r) => setAlertas(r.data.results))
        .catch(() => setAlertas([])),
      reportesApi.dashboard()
        .then((r) => setEstados(r.data.data.proyectos_por_estado))
        .catch(() => setEstados([])),
      Promise.all(ROLES.map((rol) => usuariosApi.list({ rol, page_size: '1' }).then((r) => r.data.count)))
        .then(setRoles)
        .catch(() => setRoles([])),
      Promise.all([
        fechasUltimoAnio((p) => proyectosApi.list({ page: String(p), page_size: '100', ordering: '-creado_en' }).then((r) => r.data)),
        fechasUltimoAnio((p) => usuariosApi.list({ page: String(p), page_size: '100', ordering: '-creado_en' }).then((r) => r.data)),
      ])
        .then(([proyectos, usuarios]) => setRegistros({ proyectos, usuarios }))
        .catch(() => setRegistros({ proyectos: [], usuarios: [] })),
    ])
  }, [])

  useEffect(() => { cargar() }, [cargar])

  const indicadores: Indicador[] = [
    { etiqueta: 'Proyectos', valor: totalProyectos, icono: FolderKanban, ruta: '/admin/proyectos' },
    { etiqueta: 'Convenios', valor: totalConvenios, icono: Handshake, ruta: '/admin/convenios' },
    { etiqueta: 'Usuarios registrados', valor: totalUsuarios, icono: Users, ruta: '/admin/usuarios' },
    { etiqueta: 'Solicitudes de acceso', valor: solicitudes, icono: UserPlus, ruta: '/admin/usuarios', atencion: true },
  ]

  const categoriasMes = useMemo(
    () => Array.from({ length: meses }, (_, i) => {
      const m = format(subMonths(new Date(), meses - 1 - i), 'MMM', { locale: es }).replace('.', '')
      return m.charAt(0).toUpperCase() + m.slice(1)
    }),
    [meses],
  )

  const datosEstados = (estados ?? []).map((e) => ({
    nombre: ESTADO_PROYECTO_LABELS[e.estado] || e.estado,
    valor: e.total,
    color: colorEstado(e.estado),
  }))

  return (
    <div className="space-y-6">
      <Bienvenida
        titulo="Panel de administración"
        nombre={nombre}
        rol={ROL_LABELS[user?.rol || 'ADMIN']}
        mensaje="Resumen general del sistema de vinculación."
      />

      <PanelIndicadores items={indicadores} />

      {/* Fila 1: tendencia de registros + usuarios por rol */}
      <div className="grid gap-6 lg:grid-cols-5">
        <TarjetaPanel
          className="lg:col-span-3"
          titulo="Registros en el sistema"
          subtitulo="Proyectos y usuarios nuevos por mes"
          accion={
            <div className="flex shrink-0 items-center gap-2">
              <Segmentos
                opciones={[{ valor: 6 as const, texto: '6 meses' }, { valor: 12 as const, texto: '12 meses' }]}
                valor={meses}
                onCambio={setMeses}
              />
              <BotonActualizar onActualizar={cargar} mensaje="Panel actualizado" />
            </div>
          }
        >
          {registros ? (
            <div className="px-2 pb-2">
              <GraficoArea
                categorias={categoriasMes}
                series={[
                  { name: 'Proyectos', data: porMes(registros.proyectos, meses), color: COLOR.marino2 },
                  { name: 'Usuarios', data: porMes(registros.usuarios, meses), color: COLOR.naranja },
                ]}
              />
            </div>
          ) : (
            <Vacio cargando texto="" />
          )}
        </TarjetaPanel>

        <TarjetaPanel className="lg:col-span-2" titulo="Usuarios por rol" subtitulo="Cuentas registradas en cada rol" enlace="/admin/usuarios" textoEnlace="Ver usuarios">
          {roles && roles.length ? (
            <div className="px-2 pb-2">
              <GraficoColumnas categorias={ROLES.map((r) => ROL_LABELS[r] ?? r)} valores={roles} colores={COLOR_ROL} />
            </div>
          ) : (
            <Vacio cargando={roles === null} texto="Sin datos de usuarios." />
          )}
        </TarjetaPanel>
      </div>

      {/* Fila 2: alertas, estados de proyectos y actividad */}
      <div className="grid gap-6 lg:grid-cols-3">
        <TarjetaPanel titulo="Alertas pendientes" enlace="/admin/alertas" textoEnlace="Ver alertas">
          {alertas && alertas.length > 0
            ? <ListaAlertasPanel alertas={alertas} />
            : <Vacio cargando={alertas === null} texto="No hay alertas pendientes." />}
        </TarjetaPanel>

        <TarjetaPanel titulo="Proyectos por estado" enlace="/admin/proyectos" textoEnlace="Ver proyectos">
          {datosEstados.some((d) => d.valor > 0)
            ? <DonaEstados datos={datosEstados} etiquetaTotal="Proyectos" />
            : <Vacio cargando={estados === null} texto="Todavía no hay proyectos." />}
        </TarjetaPanel>

        <TarjetaPanel titulo="Actividad reciente" enlace="/admin/auditoria" textoEnlace="Ver auditoría">
          {actividad && actividad.length > 0
            ? <ListaActividadPanel registros={actividad} />
            : <Vacio cargando={actividad === null} texto="Todavía no hay acciones registradas." />}
        </TarjetaPanel>
      </div>
    </div>
  )
}
