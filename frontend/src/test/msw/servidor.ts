import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { pagina } from './datos'

/** Las rutas son las mismas del backend: `/api/v1/...` (API_BASE del frontend). */
export const API = '*/api/v1'

/**
 * Listados secundarios que piden las pantallas del M1 al montarse. Por defecto vienen vacíos;
 * cada prueba sobreescribe con `servidor.use(...)` lo que necesita.
 */
const LISTADOS_VACIOS = [
  'actividades', 'participantes', 'auditoria/registros', 'alineaciones', 'beneficiarios', 'firmas',
  'anexos', 'revisiones', 'usuarios', 'carreras', 'instituciones', 'marco-logico', 'informes', 'avances',
  'evidencias',
]

export const manejadoresBase = [
  ...LISTADOS_VACIOS.map((recurso) => http.get(`${API}/${recurso}/`, () => HttpResponse.json(pagina([])))),
  http.get(`${API}/proyectos/:id/dispositivos/`, () => HttpResponse.json({ success: true, message: '', data: [] })),
]

export const servidor = setupServer(...manejadoresBase)
