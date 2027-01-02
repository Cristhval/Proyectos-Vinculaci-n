"""Servicio IoT: punto de entrada de AWS Lambda (API Gateway HTTP API, formato 2.0).

	POST /api/v1/iot/mediciones/                 el ESP32 envía una medición
	GET  /api/v1/dispositivos/{id}/mediciones/   la web lee el historial
	PUT  /interno/dispositivos/{id}              la API de proyectos copia un dispositivo
	POST /interno/lecturas                       última lectura de varios dispositivos
	POST /interno/dispositivos/{id}/mediciones   copia del historial anterior
	GET  /salud
"""
import base64
import json
import logging
import os
import re
from datetime import datetime, timezone

import boto3
from botocore.config import Config

import credenciales
from dominio import VARIABLES, leer_fecha, validar_medicion
from errores import AccesoDenegado, ErrorServicio, NoEncontrado
from repositorio import INDICADORES, RepositorioIoT

log = logging.getLogger()
log.setLevel(logging.INFO)

TAMANO_MAXIMO_PAGINA = 500
LECTURAS_MAXIMAS = 5000  # tope de mediciones que recorre una consulta paginada
LOTE_MAXIMO = 500
CUERPO_MAXIMO_DISPOSITIVO = 2048


class Peticion:
	def __init__(self, evento):
		self.metodo = evento['requestContext']['http']['method']
		self.ruta = evento['rawPath']
		self.cabeceras = {k.lower(): v for k, v in (evento.get('headers') or {}).items()}
		self.parametros = evento.get('queryStringParameters') or {}
		cuerpo = evento.get('body') or ''
		self.cuerpo = base64.b64decode(cuerpo) if evento.get('isBase64Encoded') else cuerpo.encode()

	def json(self, maximo=None):
		if maximo and len(self.cuerpo) > maximo:
			raise ErrorServicio('El cuerpo de la petición es demasiado grande.')
		try:
			return json.loads(self.cuerpo)
		except (ValueError, RecursionError):
			raise ErrorServicio('El cuerpo no es un JSON válido.') from None

	def entero(self, nombre, defecto, maximo):
		try:
			valor = int(self.parametros.get(nombre, defecto))
		except ValueError:
			valor = defecto
		return min(maximo, valor) if valor >= 1 else defecto


def _respuesta(codigo, cuerpo, cabeceras=None):
	return {
		'statusCode': codigo,
		'headers': {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', **(cabeceras or {})},
		'body': json.dumps(cuerpo, ensure_ascii=False),
	}


def _api(mensaje, datos=None, codigo=200):
	return _respuesta(codigo, {'success': codigo < 400, 'message': mensaje, 'data': datos})


class ServicioIoT:
	"""Une credenciales, reglas y repositorio. ``reloj`` se inyecta para poder probarlo."""

	def __init__(self, repositorio, clave, reloj=lambda: datetime.now(timezone.utc)):
		self._repositorio = repositorio
		self._reloj = reloj
		self._pases = credenciales.VerificadorPases(clave, reloj)
		self._rutas = (
			('GET', r'/salud', self.salud),
			('POST', r'/api/v1/iot/mediciones', self.recibir),
			('GET', r'/api/v1/dispositivos/(\d{1,18})/mediciones', self.historial),
			('PUT', r'/interno/dispositivos/(\d{1,18})', self.guardar_dispositivo),
			('POST', r'/interno/dispositivos/(\d{1,18})/mediciones', self.importar),
			('POST', r'/interno/lecturas', self.lecturas),
		)

	def atender(self, evento):
		peticion = Peticion(evento)
		if peticion.metodo == 'OPTIONS':  # los encabezados CORS los agrega API Gateway
			return {'statusCode': 204}
		try:
			for metodo, patron, accion in self._rutas:
				coincide = re.fullmatch(patron + '/?', peticion.ruta)
				if coincide and metodo == peticion.metodo:
					return accion(peticion, *map(int, coincide.groups()))
			raise NoEncontrado('La ruta no existe.')
		except ErrorServicio as error:
			return _respuesta(
				error.codigo, {'success': False, 'message': str(error), 'data': error.datos}, error.cabeceras,
			)
		except Exception:
			log.exception('Error no controlado en %s %s', peticion.metodo, peticion.ruta)
			return _api('Error interno del servicio IoT.', codigo=500)

	def salud(self, _peticion):
		return _api('Servicio IoT en línea.')

	# --- Dispositivo ------------------------------------------------------------------

	def recibir(self, peticion):
		dispositivo = self._repositorio.buscar_por_token(credenciales.hash_dispositivo(peticion.cabeceras))
		if dispositivo is None:
			raise credenciales.token_invalido()
		if not dispositivo['monitoreo_activo']:
			raise AccesoDenegado(
				'El monitoreo ambiental del proyecto está desactivado: no se reciben mediciones.'
			)
		valores, ignoradas = validar_medicion(dispositivo, peticion.json(CUERPO_MAXIMO_DISPOSITIVO))
		medicion = self._repositorio.registrar(dispositivo, valores, self._reloj())
		return _api('Medición registrada.', {**medicion, 'ignoradas': ignoradas}, 201)

	# --- Web --------------------------------------------------------------------------

	def historial(self, peticion, dispositivo_id):
		pase = self._pases.verificar(peticion.cabeceras, credenciales.AUDIENCIA_LECTURA)
		if pase.get('sub') != str(dispositivo_id):
			raise AccesoDenegado('El pase es de otro dispositivo.')
		desde, hasta = peticion.parametros.get('desde'), peticion.parametros.get('hasta')
		tamano = peticion.entero('page_size', 10, TAMANO_MAXIMO_PAGINA)
		pagina = peticion.entero('page', 1, 10**6)
		if pagina > 1 and pagina * tamano > LECTURAS_MAXIMAS:
			raise ErrorServicio('Hay demasiadas mediciones: elija un rango de fechas más corto.')
		mediciones, total = self._repositorio.historial(
			dispositivo_id,
			leer_fecha(desde) if desde else None,
			leer_fecha(hasta, fin_del_dia=True) if hasta else None,
			pagina, tamano, contar=peticion.parametros.get('contar') != 'false',
		)
		siguiente = f'?page={pagina + 1}&page_size={tamano}' if total > pagina * tamano else None
		return _respuesta(200, {'count': total, 'next': siguiente, 'previous': None, 'results': mediciones})

	# --- API de proyectos -------------------------------------------------------------

	def _interno(self, peticion):
		self._pases.verificar(peticion.cabeceras, credenciales.AUDIENCIA_INTERNA)
		datos = peticion.json()
		if not isinstance(datos, dict):
			raise ErrorServicio('El cuerpo debe ser un objeto JSON.')
		return datos

	def guardar_dispositivo(self, peticion, dispositivo_id):
		datos = self._interno(peticion)
		token_hash = datos.get('token_hash') or ''
		if not all(isinstance(datos.get(campo), bool) for campo in INDICADORES):
			raise ErrorServicio(f'Faltan campos verdadero/falso: {", ".join(INDICADORES)}.')
		if not isinstance(token_hash, str) or not re.fullmatch(r'([0-9a-f]{64})?', token_hash):
			raise ErrorServicio('token_hash debe ser un SHA-256 en hexadecimal.')
		self._repositorio.guardar_dispositivo(dispositivo_id, token_hash, datos)
		return _api('Dispositivo guardado.')

	def lecturas(self, peticion):
		ids = self._interno(peticion).get('ids')
		if not isinstance(ids, list) or len(ids) > LOTE_MAXIMO or not all(type(i) is int for i in ids):
			raise ErrorServicio(f'"ids" debe ser una lista de hasta {LOTE_MAXIMO} números.')
		return _api('Últimas lecturas.', self._repositorio.ultimas_lecturas(ids))

	def importar(self, peticion, dispositivo_id):
		filas = self._interno(peticion).get('mediciones')
		if not isinstance(filas, list) or not 1 <= len(filas) <= LOTE_MAXIMO:
			raise ErrorServicio(f'"mediciones" debe ser una lista de 1 a {LOTE_MAXIMO} elementos.')
		todo = {indicador: True for _, indicador, *_ in VARIABLES}
		mediciones = []
		for fila in filas:
			valores, _ = validar_medicion(todo, fila)
			mediciones.append((leer_fecha(fila.get('fecha_hora')), valores))
		self._repositorio.importar(dispositivo_id, mediciones)
		return _api('Mediciones copiadas.', {'copiadas': len(mediciones)})


_servicio = None


def manejador(evento, _contexto):
	global _servicio
	if _servicio is None:  # se reutiliza mientras la Lambda siga activa
		red = Config(connect_timeout=2, read_timeout=4, retries={'max_attempts': 3, 'mode': 'standard'})
		tabla = boto3.resource('dynamodb', config=red).Table(os.environ['TABLA'])
		_servicio = ServicioIoT(RepositorioIoT(tabla), os.environ['IOT_SERVICIO_CLAVE'])
	return _servicio.atender(evento)
