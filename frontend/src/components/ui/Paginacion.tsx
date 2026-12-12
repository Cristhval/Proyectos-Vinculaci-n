import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react'

const BOTON_PAGINA =
  'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-btn border border-[#E2E8F0] bg-white px-4 text-[13px] font-medium text-[#1E293B] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white md:flex-none'

/** Números de página visibles: todas si son pocas; si no, primera, vecinas de la actual y última. */
function getPaginas(page: number, totalPages: number): (number | '…')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  let inicio = Math.max(2, Math.min(page - 1, totalPages - 4))
  let fin = Math.min(totalPages - 1, Math.max(page + 1, 5))
  if (inicio === 3) inicio = 2 // no ocultar una sola página tras «…»
  if (fin === totalPages - 2) fin = totalPages - 1
  const medio = Array.from({ length: fin - inicio + 1 }, (_, i) => inicio + i)
  return [1, ...(inicio > 2 ? ['…' as const] : []), ...medio, ...(fin < totalPages - 1 ? ['…' as const] : []), totalPages]
}

interface PaginacionProps {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  /** Si se omite, no se muestra el selector de filas por página. */
  onPageSize?: (size: number) => void
  opciones?: number[]
  /** Se coloca como barra separada bajo la tabla (por defecto) o dentro de la tarjeta. */
  dentro?: boolean
}

/**
 * Paginación del sistema: filas por página, números de página (la actual en naranja)
 * y botones Anterior / Siguiente.
 */
export default function Paginacion({ page, pageSize, total, onPage, onPageSize, opciones = [10, 20, 50], dentro = false }: PaginacionProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <nav
      aria-label="Paginación"
      className={`flex flex-col gap-3 bg-white px-4 py-3 md:flex-row md:items-center md:justify-between ${
        dentro ? 'border-t border-line' : '-mt-3 rounded-xl border border-[#EDF0F5]'
      }`}
    >
      <div className="flex items-center gap-3 md:flex-1">
        {onPageSize && (
        <div className="relative">
          <select
            aria-label="Filas por página"
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-10 cursor-pointer appearance-none rounded-btn border border-[#E2E8F0] bg-white pl-4 pr-10 text-[13px] font-medium text-[#1E293B] transition-colors hover:bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-ink/10"
          >
            {opciones.map((n) => (
              <option key={n} value={n}>{n} por página</option>
            ))}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]" />
        </div>
        )}
        <span className={`text-[12.5px] text-[#64748B] ${onPageSize ? 'hidden sm:inline' : ''}`}>
          {from}–{to} de {total}
        </span>
      </div>

      <div className="flex justify-center">
        <div className="inline-flex h-10 items-center gap-0.5 rounded-btn border border-[#E2E8F0] bg-white px-1">
          {getPaginas(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="px-1.5 text-[13px] text-[#94A3B8]">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPage(p)}
                aria-label={`Página ${p}`}
                aria-current={p === page ? 'page' : undefined}
                className={`h-8 min-w-8 rounded-btn px-2 text-[13px] transition-colors ${
                  p === page ? 'bg-naranja font-semibold text-white' : 'font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                {p}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="flex gap-2 md:flex-1 md:justify-end">
        <button type="button" onClick={() => onPage(Math.max(1, page - 1))} disabled={page === 1} className={BOTON_PAGINA}>
          <ArrowLeft size={16} />
          Anterior
        </button>
        <button type="button" onClick={() => onPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} className={BOTON_PAGINA}>
          Siguiente
          <ArrowRight size={16} />
        </button>
      </div>
    </nav>
  )
}
