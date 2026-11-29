import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Table } from '@/components/ui'
import { formatDateTime } from '@/lib/formatters'
import type { Medicion } from '@/types/iot'
import { formatValor, type MetaVariable } from './variables'

const POR_PAGINA = 10

interface Props {
  variables: MetaVariable[]
  /** Mediciones del rango en orden cronológico ascendente. */
  mediciones: Medicion[]
  total: number
  cargando: boolean
}

/** Tabla detallada de mediciones con paginación en cliente (las más recientes primero). */
export default function TablaMediciones({ variables, mediciones, total, cargando }: Props) {
  const [pagina, setPagina] = useState(0)

  const ordenadas = useMemo(() => [...mediciones].reverse(), [mediciones])
  const totalPaginas = Math.max(1, Math.ceil(ordenadas.length / POR_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas - 1)
  const visibles = ordenadas.slice(paginaActual * POR_PAGINA, paginaActual * POR_PAGINA + POR_PAGINA)

  const columnas = [
    {
      key: 'fecha_hora',
      header: 'Fecha y hora',
      render: (m: Medicion) => <span className="whitespace-nowrap text-sm text-ink">{formatDateTime(m.fecha_hora)}</span>,
    },
    ...variables.map((v) => ({
      key: v.clave,
      header: `${v.etiqueta} (${v.unidad})`,
      className: 'tabular-nums',
      render: (m: Medicion) => <span className="text-sm text-ink-texto">{formatValor(m[v.clave], v)}</span>,
    })),
  ]

  const hayMas = total > mediciones.length

  return (
    <div className="space-y-3">
      {hayMas && (
        <p className="text-[12px] text-ink-muted">
          Se muestran las {mediciones.length} mediciones más recientes del rango. Usa «Exportar CSV» para descargarlas todas.
        </p>
      )}

      <Table
        columns={columnas}
        data={visibles}
        keyExtractor={(m) => m.id}
        loading={cargando && mediciones.length === 0}
        emptyMessage="Sin mediciones en este rango"
      />

      {ordenadas.length > POR_PAGINA && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] text-ink-muted">Página {paginaActual + 1} de {totalPaginas}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPagina((p) => Math.max(0, p - 1))}
              disabled={paginaActual === 0}
              className="inline-flex items-center gap-1 rounded-btn border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-bg-soft disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Anterior
            </button>
            <button
              type="button"
              onClick={() => setPagina((p) => Math.min(totalPaginas - 1, p + 1))}
              disabled={paginaActual >= totalPaginas - 1}
              className="inline-flex items-center gap-1 rounded-btn border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-bg-soft disabled:cursor-not-allowed disabled:opacity-40"
            >
              Siguiente <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
