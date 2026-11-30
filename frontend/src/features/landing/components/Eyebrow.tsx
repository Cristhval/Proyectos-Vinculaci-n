/** Antetítulo de sección: minúscula, naranja, 14 px seminegrita, con un punto de 6 px. */
export default function Eyebrow({ children }: { children: string }) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold text-naranja">
      <span className="h-1.5 w-1.5 rounded-full bg-naranja" aria-hidden="true" />
      {children}
    </p>
  )
}
