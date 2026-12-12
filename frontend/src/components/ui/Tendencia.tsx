import { TrendingUp, TrendingDown, ChevronsUp, ChevronsDown, Minus } from 'lucide-react'

/* ── Tendencia de las tarjetas de resumen ──
   Compara cuántos registros se crearon en las últimas 4 semanas con las 4 anteriores
   (según su fecha de creación) y lo muestra con un icono: verde si sube, rojo si baja,
   gris si se mantiene. */

export interface DatosTendencia { actual: number; previo: number }

const MS_4_SEMANAS = 28 * 24 * 60 * 60 * 1000

/** Cuenta fechas en las últimas 4 semanas (actual) y en las 4 anteriores (previo). */
export function compararPeriodos(fechas: (string | null | undefined)[]): DatosTendencia {
  const ahora = Date.now()
  let actual = 0
  let previo = 0
  for (const f of fechas) {
    if (!f) continue
    const hace = ahora - new Date(f).getTime()
    if (hace >= 0 && hace < MS_4_SEMANAS) actual += 1
    else if (hace >= MS_4_SEMANAS && hace < 2 * MS_4_SEMANAS) previo += 1
  }
  return { actual, previo }
}

const ESTILO_TENDENCIA = {
  sube: { Rayo: TrendingUp, Flechas: ChevronsUp, color: 'text-emerald-600', texto: 'subieron' },
  baja: { Rayo: TrendingDown, Flechas: ChevronsDown, color: 'text-red-600', texto: 'bajaron' },
  igual: { Rayo: Minus, Flechas: null, color: 'text-ink-light', texto: 'se mantuvieron' },
} as const

/** Indicador minimalista: rayito de tendencia con dos flechitas hacia arriba o hacia abajo. */
export default function Tendencia({ datos, que = 'Registros' }: { datos: DatosTendencia; que?: string }) {
  const direccion = datos.actual > datos.previo ? 'sube' : datos.actual < datos.previo ? 'baja' : 'igual'
  const { Rayo, Flechas, color, texto } = ESTILO_TENDENCIA[direccion]
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${color}`}
      title={`${que} ${texto}: ${datos.actual} en las últimas 4 semanas frente a ${datos.previo} en las 4 anteriores`}
    >
      <Rayo size={22} strokeWidth={2} />
      {Flechas && <Flechas size={14} strokeWidth={2.4} />}
    </span>
  )
}

/**
 * Fechas de creación de las últimas 8 semanas, pidiendo las páginas de la más reciente a la
 * más antigua (ordering=-creado_en) y deteniéndose en cuanto aparece una más antigua.
 * Normalmente basta una sola consulta.
 */
export async function fechasRecientes<T extends { creado_en?: string | null }>(
  pedirPagina: (pagina: number) => Promise<{ results: T[]; next?: string | null }>,
  filtro: (item: T) => boolean = () => true,
): Promise<{ todas: string[]; filtradas: (pred: (item: T) => boolean) => string[] }> {
  const limite = Date.now() - 2 * MS_4_SEMANAS
  const items: T[] = []
  for (let pagina = 1; pagina <= 20; pagina++) {
    const { results, next } = await pedirPagina(pagina)
    let fuera = false
    for (const it of results) {
      if (it.creado_en && new Date(it.creado_en).getTime() < limite) { fuera = true; break }
      items.push(it)
    }
    if (fuera || !next || !results.length) break
  }
  const fechas = (pred: (item: T) => boolean) => items.filter((i) => filtro(i) && pred(i)).map((i) => i.creado_en ?? '')
  return { todas: fechas(() => true), filtradas: fechas }
}
