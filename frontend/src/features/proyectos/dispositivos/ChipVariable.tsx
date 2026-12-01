import { Droplets, Thermometer, Wind } from 'lucide-react'
import type { ReactNode } from 'react'

const VARIABLES: Record<string, { etiqueta: string; icono: ReactNode }> = {
  temperatura: { etiqueta: 'Temp', icono: <Thermometer size={11} aria-hidden="true" /> },
  humedad: { etiqueta: 'Hum', icono: <Droplets size={11} aria-hidden="true" /> },
  co2: { etiqueta: 'CO₂', icono: <Wind size={11} aria-hidden="true" /> },
}

export default function ChipVariable({ variable }: { variable: string }) {
  const datos = VARIABLES[variable]
  if (!datos) return null

  return (
    <span className="inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md bg-bg-muted px-1.5 text-[11px] font-medium text-ink-muted">
      {datos.icono}
      {datos.etiqueta}
    </span>
  )
}
