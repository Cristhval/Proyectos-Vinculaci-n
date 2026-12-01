import { useCallback, useEffect, useRef, useState } from 'react'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { Plus, Power, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { Bloque, Vacio } from '@/components/panel/Bloques'
import { Button, ConfirmModal } from '@/components/ui'
import { dispositivosApi, mensajeDeError } from '@/api/dispositivos'
import { usePollingVisible } from '@/hooks/usePollingVisible'
import { formatDateTime } from '@/lib/formatters'
import type { Dispositivo, RegistrarDispositivoDatos, RespuestaConToken } from '@/types/iot'
import DispositivoFormModal from './DispositivoFormModal'
import FilaDispositivo from './FilaDispositivo'
import TarjetaDispositivo from './TarjetaDispositivo'
import MonitoreoDispositivo from './monitoreo/MonitoreoDispositivo'
import TokenDispositivoModal from './TokenDispositivoModal'

/** Cada cuánto se vuelve a pedir el estado de conexión mientras la pestaña está abierta (PA-28.5). */
const REFRESCO_MS = 60_000

interface Props {
  proyectoId: number
  monitoreoActivo: boolean
  /** Responsable, coordinador o admin. Solo oculta botones: el backend vuelve a validar. */
  puedeGestionar: boolean
}

type Confirmacion = { tipo: 'baja' | 'regenerar'; dispositivo: Dispositivo } | null
type TokenVisible = { token: string; identificador: string; titulo: string } | null

export default function DispositivosTab({ proyectoId, monitoreoActivo, puedeGestionar }: Props) {
  const [dispositivos, setDispositivos] = useState<Dispositivo[]>([])
  const [cargando, setCargando] = useState(true)
  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<Dispositivo | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null)
  const [procesando, setProcesando] = useState(false)
  const [tokenVisible, setTokenVisible] = useState<TokenVisible>(null)
  const [seleccionado, setSeleccionado] = useState<Dispositivo | null>(null)
  const [ultimaActualizacion, setUltimaActualizacion] = useState<Date | null>(null)
  const montado = useRef(true)

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true)
    try {
      const { data } = await dispositivosApi.listar(proyectoId)
      if (montado.current) {
        setDispositivos(data.data)
        setUltimaActualizacion(new Date())
      }
    } catch (err) {
      // En el refresco automático no se insiste con un toast cada minuto.
      if (!silencioso) toast.error(mensajeDeError(err, 'No se pudieron cargar los dispositivos.'))
    } finally {
      if (montado.current && !silencioso) setCargando(false)
    }
  }, [proyectoId])

  useEffect(() => {
    montado.current = true
    cargar()
    return () => { montado.current = false }
  }, [cargar])
  // Refresco cada minuto, en pausa si la pestaña del navegador está oculta.
  usePollingVisible(() => cargar(true), REFRESCO_MS)

  const reemplazar = (d: Dispositivo) =>
    setDispositivos((lista) => {
      const existe = lista.some((x) => x.id === d.id)
      return existe ? lista.map((x) => (x.id === d.id ? d : x)) : [d, ...lista]
    })

  const mostrarToken = (r: RespuestaConToken, titulo: string) =>
    setTokenVisible({ token: r.token, identificador: r.dispositivo.identificador, titulo })

  const abrirRegistro = () => { setEditando(null); setFormAbierto(true) }
  const abrirEdicion = (d: Dispositivo) => { setEditando(d); setFormAbierto(true) }

  const guardar = async (datos: RegistrarDispositivoDatos) => {
    setGuardando(true)
    try {
      if (editando) {
        const { data } = await dispositivosApi.editar(editando.id, { nombre: datos.nombre, descripcion: datos.descripcion })
        reemplazar(data.data)
        toast.success(data.message)
      } else {
        const { data } = await dispositivosApi.registrar(proyectoId, datos)
        reemplazar(data.data.dispositivo)
        mostrarToken(data.data, 'Dispositivo registrado')
        toast.success(data.message)
      }
      setFormAbierto(false)
    } catch (err) {
      toast.error(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  const confirmar = async () => {
    if (!confirmacion) return
    const { tipo, dispositivo } = confirmacion
    setProcesando(true)
    try {
      if (tipo === 'baja') {
        const { data } = await dispositivosApi.darDeBaja(dispositivo.id)
        reemplazar(data.data)
        toast.success(data.message)
      } else {
        const { data } = await dispositivosApi.regenerarToken(dispositivo.id)
        reemplazar(data.data.dispositivo)
        mostrarToken(data.data, 'Token regenerado')
        toast.success(data.message)
      }
      setConfirmacion(null)
    } catch (err) {
      toast.error(mensajeDeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const hayDispositivos = dispositivos.length > 0
  const enLinea = dispositivos.filter((d) => d.activo && d.estado_conexion === 'EN_LINEA').length
  const fechaRelativa = (fecha: string | null) => fecha
    ? formatDistanceToNow(parseISO(fecha), { addSuffix: true, locale: es })
    : 'Sin lecturas'
  const abrirMonitoreo = (dispositivo: Dispositivo) => setSeleccionado(dispositivo)
  const menuAcciones = (dispositivo: Dispositivo) => ({
    onEditar: () => abrirEdicion(dispositivo),
    onRegenerarToken: () => setConfirmacion({ tipo: 'regenerar', dispositivo }),
    onDarDeBaja: () => setConfirmacion({ tipo: 'baja', dispositivo }),
  })

  // Vista de monitoreo del dispositivo elegido; se mantiene fresco con el sondeo de la lista.
  const seleccionadoActual = seleccionado
    ? dispositivos.find((d) => d.id === seleccionado.id) ?? seleccionado
    : null
  if (seleccionadoActual) {
    return <MonitoreoDispositivo dispositivo={seleccionadoActual} onVolver={() => setSeleccionado(null)} />
  }

  return (
    <div className="space-y-4">
      {!monitoreoActivo && (
        <Bloque titulo="Monitoreo ambiental desactivado">
          <div className="flex items-start gap-3 px-5 py-6">
            <span className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-bg-muted text-ink-muted">
              <Power size={16} />
            </span>
            <div className="text-sm text-ink-muted">
              <p className="font-medium text-ink">Este proyecto no tiene el monitoreo ambiental activo.</p>
              <p className="mt-1">
                Mientras esté desactivado no se pueden registrar dispositivos ni recibir mediciones.
                El responsable del proyecto o la coordinación pueden activarlo cuando el proyecto esté aprobado o en ejecución.
                {hayDispositivos && ' Los dispositivos y su historial se conservan.'}
              </p>
            </div>
          </div>
        </Bloque>
      )}

      {(monitoreoActivo || cargando || hayDispositivos) && (
        <Bloque titulo="Dispositivos IoT">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2 text-[13px] text-ink-muted">
              <span className="font-medium text-ink">
                {cargando
                  ? 'Cargando dispositivos…'
                  : `${dispositivos.length} dispositivo${dispositivos.length === 1 ? '' : 's'} · ${enLinea} en línea`}
              </span>
              {ultimaActualizacion && (
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted"
                  title={`Última actualización: ${formatDateTime(ultimaActualizacion.toISOString())}`}
                  aria-label={`Última actualización: ${formatDateTime(ultimaActualizacion.toISOString())}`}
                >
                  <RefreshCw size={13} aria-hidden="true" />
                </span>
              )}
            </div>
            {puedeGestionar && monitoreoActivo && (
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={abrirRegistro}>
                Registrar dispositivo
              </Button>
            )}
          </div>
          {!cargando && !hayDispositivos ? (
            <Vacio texto={puedeGestionar
              ? 'Aún no hay dispositivos. Registre el primero para empezar a recibir mediciones.'
              : 'Este proyecto aún no tiene dispositivos registrados.'}
            />
          ) : (
              <div className="p-3 sm:p-4">
                {cargando ? (
                  <>
                    <div className="hidden space-y-2 lg:block" aria-busy="true" aria-label="Cargando dispositivos">
                      {[0, 1, 2].map((fila) => (
                        <div key={fila} className="h-[60px] animate-pulse rounded-md bg-bg-soft motion-reduce:animate-none" />
                      ))}
                    </div>
                    <div className="space-y-2 lg:hidden" aria-busy="true" aria-label="Cargando dispositivos">
                      {[0, 1, 2].map((fila) => (
                        <div key={fila} className="h-28 animate-pulse rounded-lg bg-bg-soft motion-reduce:animate-none" />
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="hidden overflow-hidden rounded-lg border border-line lg:block">
                      <table className="w-full table-fixed border-collapse">
                        <colgroup>
                          <col className="w-[23%]" />
                          <col className="w-[18%]" />
                          <col className="w-[16%]" />
                          <col className="w-[21%]" />
                          <col className="w-[22%]" />
                        </colgroup>
                        <thead className="border-b border-line bg-bg-soft">
                          <tr>
                            {['Dispositivo', 'Variables', 'Estado', 'Última lectura', 'Acciones'].map((titulo, indice) => (
                              <th
                                key={titulo}
                                scope="col"
                                className={`px-3 py-2.5 text-left text-[13px] font-semibold normal-case text-ink-muted ${indice === 4 ? 'text-right' : ''}`}
                              >
                                {titulo}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {dispositivos.map((dispositivo) => (
                            <FilaDispositivo
                              key={dispositivo.id}
                              dispositivo={dispositivo}
                              puedeGestionar={puedeGestionar}
                              fechaRelativa={fechaRelativa}
                              onAbrir={() => abrirMonitoreo(dispositivo)}
                              {...menuAcciones(dispositivo)}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ul className="space-y-2 lg:hidden">
                      {dispositivos.map((dispositivo) => (
                        <li key={dispositivo.id}>
                          <TarjetaDispositivo
                            dispositivo={dispositivo}
                            puedeGestionar={puedeGestionar}
                            fechaRelativa={fechaRelativa}
                            onAbrir={() => abrirMonitoreo(dispositivo)}
                            {...menuAcciones(dispositivo)}
                          />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
            </div>
          )}
        </Bloque>
      )}

      <DispositivoFormModal
        open={formAbierto}
        dispositivo={editando}
        guardando={guardando}
        onCancelar={() => setFormAbierto(false)}
        onGuardar={guardar}
      />

      <ConfirmModal
        isOpen={confirmacion?.tipo === 'baja'}
        titulo="¿Dar de baja este dispositivo?"
        mensaje={`${confirmacion?.dispositivo.identificador ?? ''} dejará de enviar mediciones y su token quedará inválido. Sus mediciones se conservan. Esta acción no se puede deshacer.`}
        confirmLabel="Dar de baja"
        cancelLabel="Cancelar"
        tono="peligro"
        cargando={procesando}
        onConfirm={confirmar}
        onCancel={() => !procesando && setConfirmacion(null)}
      />

      <ConfirmModal
        isOpen={confirmacion?.tipo === 'regenerar'}
        titulo="¿Regenerar el token?"
        mensaje={`El token actual de ${confirmacion?.dispositivo.identificador ?? ''} dejará de funcionar de inmediato. Tendrá que cargar el nuevo token en el dispositivo.`}
        confirmLabel="Regenerar token"
        cancelLabel="Cancelar"
        tono="acento"
        cargando={procesando}
        onConfirm={confirmar}
        onCancel={() => !procesando && setConfirmacion(null)}
      />

      <TokenDispositivoModal
        token={tokenVisible?.token ?? null}
        identificador={tokenVisible?.identificador ?? ''}
        titulo={tokenVisible?.titulo ?? ''}
        onCerrar={() => setTokenVisible(null)}
      />
    </div>
  )
}
