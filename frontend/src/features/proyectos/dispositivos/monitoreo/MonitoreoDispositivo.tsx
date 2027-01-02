import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ChevronDown, Inbox } from 'lucide-react'
import toast from 'react-hot-toast'
import { dispositivosApi } from '@/api/dispositivos'
import { usePollingVisible } from '@/hooks/usePollingVisible'
import type { Dispositivo, Medicion } from '@/types/iot'
import EstadoConexionBadge from '../EstadoConexionBadge'
import IndicadoresTiempoReal from './IndicadoresTiempoReal'
import ResumenPorHora from './ResumenPorHora'
import HistorialGrafico from './HistorialGrafico'
import TablaMediciones from './TablaMediciones'
import { useMediciones } from './useMediciones'
import { reunirMediciones, medicionesACSV, resumenACSV, descargarCSV, type TipoExportacion } from './csv'
import { resumenPorHora } from './resumen'
import { variablesDe } from './variables'
import type { RangoId, RangoPersonalizado } from './rango'

const REFRESCO_MS = 60_000

interface Props {
  dispositivo: Dispositivo
  onVolver: () => void
}

/**
 * Vista de monitoreo de un dispositivo (componentes compuestos): tiempo real, resumen por hora,
 * historial y tabla comparten el mismo dispositivo; cada hijo resuelve su propia preocupación.
 */
export default function MonitoreoDispositivo({ dispositivo, onVolver }: Props) {
  const variables = useMemo(
    () => variablesDe(dispositivo),
    [dispositivo.mide_temperatura, dispositivo.mide_humedad, dispositivo.mide_co2], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // Tiempo real: última lectura (sin rango) refrescada con el mismo polling que la pestaña.
  const [ultima, setUltima] = useState<Medicion | null>(null)
  const [totalGlobal, setTotalGlobal] = useState<number | null>(null)

  const cargarUltima = useCallback(() => {
    dispositivosApi
      .mediciones(dispositivo.id, { page: 1, page_size: 1, contar: false })
      .then(({ data }) => {
        setUltima(data.results[0] ?? null)
        setTotalGlobal(data.count)
      })
      .catch(() => { /* silencioso: no romper el panel por un fallo puntual del sondeo */ })
  }, [dispositivo.id])

  useEffect(() => { cargarUltima() }, [cargarUltima])
  usePollingVisible(cargarUltima, REFRESCO_MS)

  // Resumen por hora: siempre las últimas 24 h, independiente del rango del historial.
  const ventana24h = useMediciones(dispositivo.id, { rango: '24h' })
  const filasResumen = useMemo(() => resumenPorHora(ventana24h.mediciones, variables), [ventana24h.mediciones, variables])

  // Historial (gráficos + tabla): rango elegido (Strategy).
  const [rango, setRango] = useState<RangoId>('24h')
  const [personalizado, setPersonalizado] = useState<RangoPersonalizado>({})
  const historial = useMediciones(dispositivo.id, { rango, personalizado })

  const [exportando, setExportando] = useState(false)
  const exportar = async (tipo: TipoExportacion) => {
    setExportando(true)
    try {
      const todas = await reunirMediciones(dispositivo.id, historial.ventana)
      if (todas.length === 0) {
        toast.error('No hay mediciones para exportar en este rango.')
        return
      }
      const sufijo = new Date().toISOString().slice(0, 10)
      if (tipo === 'resumen') {
        const filas = resumenPorHora(todas, variables)
        descargarCSV(`resumen-por-hora-${dispositivo.identificador}-${sufijo}.csv`, resumenACSV(filas, variables))
        toast.success(`Resumen exportado (${filas.length} horas)`)
      } else {
        descargarCSV(`mediciones-${dispositivo.identificador}-${sufijo}.csv`, medicionesACSV(todas, variables))
        toast.success(`${todas.length} mediciones exportadas`)
      }
    } catch {
      toast.error('No se pudo exportar el CSV.')
    } finally {
      setExportando(false)
    }
  }

  const [tablaAbierta, setTablaAbierta] = useState(false)
  const sinMedicionesNunca = totalGlobal === 0

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onVolver}
            className="inline-flex items-center gap-1.5 rounded-btn border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-bg-soft"
          >
            <ArrowLeft size={15} /> Dispositivos
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-ink">{dispositivo.nombre}</h2>
            <p className="font-mono text-[12px] text-ink-muted">{dispositivo.identificador}</p>
          </div>
        </div>
        <EstadoConexionBadge dispositivo={dispositivo} />
      </div>

      {sinMedicionesNunca ? (
        <div className="rounded-lg border border-line bg-white px-6 py-14 text-center">
          <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-bg-muted text-ink-muted">
            <Inbox size={26} />
          </span>
          <p className="text-[15px] font-semibold text-ink">Este dispositivo aún no ha enviado mediciones</p>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-muted">
            Cuando el equipo comience a enviar lecturas, aquí verás los valores en tiempo real, el resumen por hora, el historial y la tabla de mediciones.
          </p>
        </div>
      ) : (
        <>
          <IndicadoresTiempoReal
            dispositivo={dispositivo}
            variables={variables}
            ultima={ultima}
            cargando={totalGlobal === null}
          />

          <ResumenPorHora variables={variables} filas={filasResumen} cargando={ventana24h.cargando} />

          <HistorialGrafico
            variables={variables}
            mediciones={historial.mediciones}
            cargando={historial.cargando}
            error={historial.error}
            rango={rango}
            personalizado={personalizado}
            onRango={setRango}
            onPersonalizado={setPersonalizado}
            onReintentar={historial.recargar}
            exportando={exportando}
            onExportar={exportar}
          />

          <section className="overflow-hidden rounded-lg border border-line bg-white">
            <button
              type="button"
              onClick={() => setTablaAbierta((o) => !o)}
              aria-expanded={tablaAbierta}
              className="flex w-full items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-bg-soft"
            >
              <span className="text-sm font-semibold text-ink">
                Tabla detallada <span className="font-normal text-ink-muted">({historial.total})</span>
              </span>
              <ChevronDown size={16} className={`text-ink-muted transition-transform ${tablaAbierta ? 'rotate-180' : ''}`} />
            </button>
            {tablaAbierta && (
              <div className="border-t border-line p-4">
                <TablaMediciones
                  variables={variables}
                  mediciones={historial.mediciones}
                  total={historial.total}
                  cargando={historial.cargando}
                />
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
