/**
 * Insignia de estado del sistema: burbuja redonda con el fondo suave del tono y el texto
 * del mismo color (paleta única en lib/estados.ts). Ancho fijo para que queden alineadas.
 */
export default function InsigniaEstado({ fondo, texto, etiqueta, ancho = 'w-[96px]' }: {
  /** Clase de fondo del tono, p. ej. "bg-[#FCEDE8]". */
  fondo: string
  /** Clase de color de texto del tono, p. ej. "text-[#CF4A2E]". */
  texto: string
  etiqueta: string
  ancho?: string
}) {
  return (
    <span
      className={`inline-flex h-[22px] items-center justify-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold tracking-[0.01em] ring-1 ring-inset ring-black/5 ${fondo} ${texto} ${ancho}`}
      title={etiqueta}
    >
      <span className="truncate">{etiqueta}</span>
    </span>
  )
}
