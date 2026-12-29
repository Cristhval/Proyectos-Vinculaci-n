import { dispositivosApi } from '@/api/dispositivos'
import type { Medicion } from '@/types/iot'
import type { VentanaRango } from './rango'
import type { FilaResumen } from './resumen'
import type { MetaVariable } from './variables'

const TOPE_FILAS = 5000
const PAGINA = 500

/** Opciones de exportación a CSV. */
export type TipoExportacion = 'resumen' | 'todas'

/** Reúne todas las mediciones del rango recorriendo las páginas (con un tope de seguridad). */
export async function reunirMediciones(dispositivoId: number, ventana: VentanaRango): Promise<Medicion[]> {
  const todas: Medicion[] = []
  let page = 1
  while (todas.length < TOPE_FILAS) {
    const { data } = await dispositivosApi.mediciones(dispositivoId, {
      desde: ventana.desde,
      hasta: ventana.hasta,
      page,
      page_size: PAGINA,
    })
    todas.push(...data.results)
    if (!data.next) break
    page += 1
  }
  // El backend las da de más reciente a más antigua; el CSV se exporta cronológico.
  return todas.reverse()
}

/** Escapa una celda para CSV (comillas y separadores). */
function celda(valor: string | number | null): string {
  if (valor == null) return ''
  const texto = String(valor)
  return /[";\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

/** CSV de todas las mediciones (separador ";", compatible con Excel en español). */
export function medicionesACSV(mediciones: Medicion[], variables: MetaVariable[]): string {
  const encabezado = ['Fecha y hora', ...variables.map((v) => `${v.etiqueta} (${v.unidad})`)]
  const filas = mediciones.map((m) => [
    celda(m.fecha_hora),
    ...variables.map((v) => celda(m[v.clave])),
  ].join(';'))
  return [encabezado.map(celda).join(';'), ...filas].join('\r\n')
}

const redondea = (v: number | null, decimales: number): string => (v == null ? '' : v.toFixed(decimales))

/** CSV del resumen por hora: promedio, mínimo y máximo de cada variable. */
export function resumenACSV(filas: FilaResumen[], variables: MetaVariable[]): string {
  const encabezado = ['Hora']
  for (const v of variables) {
    encabezado.push(`${v.etiqueta} prom (${v.unidad})`, `${v.etiqueta} mín (${v.unidad})`, `${v.etiqueta} máx (${v.unidad})`)
  }
  const lineas = filas.map((f) => {
    const cols: string[] = [f.horaInicio]
    for (const v of variables) {
      const e = f.porVariable[v.clave]
      cols.push(redondea(e.prom, v.decimales), redondea(e.min, v.decimales), redondea(e.max, v.decimales))
    }
    return cols.map(celda).join(';')
  })
  return [encabezado.map(celda).join(';'), ...lineas].join('\r\n')
}

/** Dispara la descarga del CSV en el navegador (BOM para que Excel lea las tildes). */
export function descargarCSV(nombreArchivo: string, contenido: string): void {
  const blob = new Blob([`\uFEFF${contenido}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  URL.revokeObjectURL(url)
}
