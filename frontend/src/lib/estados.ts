/**
 * Paleta única de insignias de estado: burbuja con fondo suave del tono y texto del mismo color.
 * Todas las insignias (proyectos, convenios, actividades, prioridades, alertas y auditoría) salen de aquí.
 */
export type TonoEstado = 'neutro' | 'info' | 'revision' | 'exito' | 'atencion' | 'cierre' | 'archivo' | 'peligro'

export interface EstiloTono {
  fondo: string
  texto: string
  borde: string
  punto: string
  /** Color fuerte del tono en hex (gráficos y estilos en línea). */
  hex: string
}

/* Clases escritas completas para que Tailwind las detecte. */
export const TONOS_ESTADO: Record<TonoEstado, EstiloTono> = {
  // Borrador, pendiente
  neutro: { fondo: 'bg-[#CBD5E1]', texto: 'text-[#1E293B]', borde: 'border-[#CBD5E1]', punto: 'bg-[#1E293B]', hex: '#1E293B' },
  // En ejecución / en proceso (azul del sistema)
  info: { fondo: 'bg-[#C3D3EE]', texto: 'text-[#1A3563]', borde: 'border-[#C3D3EE]', punto: 'bg-[#1A3563]', hex: '#1A3563' },
  // En revisión (naranja del sistema)
  revision: { fondo: 'bg-[#FFCDBD]', texto: 'text-[#C2381A]', borde: 'border-[#FFCDBD]', punto: 'bg-[#C2381A]', hex: '#C2381A' },
  // Aprobado, vigente, completado
  exito: { fondo: 'bg-[#B4EBC8]', texto: 'text-[#0F6B32]', borde: 'border-[#B4EBC8]', punto: 'bg-[#0F6B32]', hex: '#0F6B32' },
  // En suspensión (ámbar)
  atencion: { fondo: 'bg-[#FCDC6E]', texto: 'text-[#7C3A0A]', borde: 'border-[#FCDC6E]', punto: 'bg-[#7C3A0A]', hex: '#7C3A0A' },
  // Finalizado (azul marino sólido)
  cierre: { fondo: 'bg-[#14213A]', texto: 'text-[#FFFFFF]', borde: 'border-[#14213A]', punto: 'bg-[#14213A]', hex: '#14213A' },
  // Cerrado, cancelado sin alarma
  archivo: { fondo: 'bg-[#94A3B8]', texto: 'text-[#FFFFFF]', borde: 'border-[#94A3B8]', punto: 'bg-[#64748B]', hex: '#64748B' },
  // Cancelado, vencido, atrasado
  peligro: { fondo: 'bg-[#FCB9B9]', texto: 'text-[#A31515]', borde: 'border-[#FCB9B9]', punto: 'bg-[#A31515]', hex: '#A31515' },
}

/** Insignia lista para usar (fondo, texto y punto) a partir de un tono. */
export function insigniaDe(t: TonoEstado) {
  const e = TONOS_ESTADO[t]
  return { bg: e.fondo, text: e.texto, dot: e.punto, pulse: false as boolean, pulseColor: undefined as string | undefined }
}

export const TONO_ESTADO_PROYECTO: Record<string, TonoEstado> = {
  BORRADOR: 'neutro',
  EN_REVISION: 'revision',
  APROBADO: 'exito',
  EN_EJECUCION: 'info',
  EN_SUSPENSION: 'atencion',
  FINALIZADO: 'cierre',
  CERRADO: 'archivo',
  CANCELADO: 'peligro',
}

export const TONO_ESTADO_CONVENIO: Record<string, TonoEstado> = {
  BORRADOR: 'neutro',
  EN_REVISION: 'revision',
  VIGENTE: 'exito',
  SUSPENDIDO: 'atencion',
  FINALIZADO: 'cierre',
  VENCIDO: 'peligro',
  CANCELADO: 'peligro',
}

export const TONO_ESTADO_ACTIVIDAD: Record<string, TonoEstado> = {
  PENDIENTE: 'neutro',
  EN_PROCESO: 'info',
  COMPLETADA: 'exito',
  ATRASADA: 'peligro',
  CANCELADA: 'archivo',
}

export const TONO_PRIORIDAD: Record<string, TonoEstado> = {
  BAJA: 'neutro',
  MEDIA: 'info',
  ALTA: 'atencion',
  CRITICA: 'peligro',
}

export const TONO_ROL_PARTICIPANTE: Record<string, TonoEstado> = {
  LIDER: 'cierre',
  DOCENTE: 'info',
  ESTUDIANTE: 'neutro',
  APOYO: 'atencion',
  EXTERNO: 'revision',
}

/** Clases de insignia (fondo + texto) para un estado según su mapa de tonos. */
export function claseInsignia(mapa: Record<string, TonoEstado>, valor: string): string {
  const t = TONOS_ESTADO[mapa[valor] ?? 'neutro']
  return `${t.fondo} ${t.texto}`
}

export function estiloDe(mapa: Record<string, TonoEstado>, valor: string): EstiloTono {
  return TONOS_ESTADO[mapa[valor] ?? 'neutro']
}
