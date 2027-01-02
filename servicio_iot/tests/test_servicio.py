"""Pruebas del servicio IoT con DynamoDB simulado (moto). Desde servicio_iot/:

	python -m unittest
"""
import hashlib
import json
import unittest
from datetime import datetime, timedelta, timezone

import jwt
from moto import mock_aws

import servidor_local  # prepara credenciales falsas y la ruta a src/
from app import ServicioIoT
from repositorio import RepositorioIoT

CLAVE = 'clave-de-prueba-de-mas-de-32-caracteres'
TOKEN = 'dv_token-de-prueba'
MEDICIONES = '/api/v1/iot/mediciones/'
LECTURA = {'temperatura': 22.5, 'humedad': 61, 'co2': 640}


def huella(token):
	return hashlib.sha256(token.encode()).hexdigest()


class Base(unittest.TestCase):
	def setUp(self):
		simulador = mock_aws()
		simulador.start()
		self.addCleanup(simulador.stop)
		self.tabla = servidor_local.crear_tabla()
		self.ahora = datetime(2027, 1, 2, 17, 0, 0, 123456, tzinfo=timezone.utc)
		self.servicio = ServicioIoT(RepositorioIoT(self.tabla), CLAVE, reloj=lambda: self.ahora)
		self.publicar()

	def llamar(self, metodo, ruta, cuerpo=None, autorizacion='', **parametros):
		respuesta = self.servicio.atender({
			'rawPath': ruta, 'headers': {'Authorization': autorizacion},
			'body': cuerpo if isinstance(cuerpo, str) else json.dumps(cuerpo),
			'queryStringParameters': {k: str(v) for k, v in parametros.items()},
			'requestContext': {'http': {'method': metodo}},
		})
		self.cabeceras = respuesta.get('headers', {})
		return respuesta['statusCode'], json.loads(respuesta.get('body') or '{}')

	def pase(self, audiencia, clave=CLAVE, minutos=1, **datos):
		exp = self.ahora + timedelta(minutes=minutos)
		return 'Bearer ' + jwt.encode({'aud': audiencia, 'exp': exp, **datos}, clave, algorithm='HS256')

	def publicar(self, dispositivo=5, token=TOKEN, **cambios):
		datos = {
			'token_hash': huella(token) if token else '', 'activo': True, 'monitoreo_activo': True,
			'mide_temperatura': True, 'mide_humedad': True, 'mide_co2': True, **cambios,
		}
		codigo, cuerpo = self.llamar('PUT', f'/interno/dispositivos/{dispositivo}', datos, self.pase('iot-interno'))
		self.assertEqual(codigo, 200, cuerpo)

	def enviar(self, datos=LECTURA, token=TOKEN):
		return self.llamar('POST', MEDICIONES, datos, f'Device {token}')

	def historial(self, dispositivo=5, **parametros):
		return self.llamar(
			'GET', f'/api/v1/dispositivos/{dispositivo}/mediciones/',
			autorizacion=self.pase('iot-lectura', sub=str(dispositivo)), **parametros,
		)

	def lecturas(self, *ids):
		return self.llamar('POST', '/interno/lecturas', {'ids': list(ids)}, self.pase('iot-interno'))[1]['data']


class RecepcionTests(Base):
	def test_medicion_valida_201_con_la_hora_del_servidor(self):
		codigo, cuerpo = self.enviar({**LECTURA, 'fecha_hora': '2000-01-01T00:00:00Z'})
		self.assertEqual(codigo, 201, cuerpo)
		self.assertEqual(cuerpo['data'], {
			'id': 1798909200123456, 'dispositivo': 5, 'temperatura': 22.5, 'humedad': 61.0, 'co2': 640.0,
			'fecha_hora': '2027-01-02T17:00:00.123456Z', 'ignoradas': [],
		})
		self.assertEqual(self.lecturas(5, 99), {'5': '2027-01-02T17:00:00.123456Z'})
		self.assertEqual(self.historial()[1]['results'][0]['temperatura'], 22.5)

	def test_token_ausente_falso_regenerado_o_de_baja_401(self):
		self.assertEqual(self.llamar('POST', MEDICIONES, LECTURA)[0], 401)
		self.assertEqual(self.cabeceras['WWW-Authenticate'], 'Device')
		for token in ('dv_falso', 'dv_', 'otro'):
			self.assertEqual(self.enviar(token=token)[0], 401)
		self.publicar(token='dv_nuevo')
		self.assertEqual(self.enviar()[0], 401)
		self.assertEqual(self.enviar(token='dv_nuevo')[0], 201)
		self.publicar(token='', activo=False)
		self.assertEqual(self.enviar(token='dv_nuevo')[0], 401)

	def test_monitoreo_apagado_403_y_conserva_el_historial(self):
		self.enviar()
		self.publicar(monitoreo_activo=False)
		self.ahora += timedelta(minutes=5)
		self.assertEqual(self.enviar()[0], 403)
		self.assertEqual(self.historial()[1]['count'], 1)

	def test_valores_no_validos_400(self):
		casos = (
			{'temperatura': -40.1}, {'temperatura': 80.5}, {'humedad': 101}, {'co2': -1}, {'co2': 10001},
			{'temperatura': 'x'}, {'humedad': True}, {'co2': 'nan'}, {'temperatura': 10**400}, {}, [], 'no-json', '[' * 2000,
			{'temperatura': 20, 'relleno': 'x' * 3000},
		)
		for caso in casos:
			with self.subTest(str(caso)[:40]):
				self.assertEqual(self.enviar(caso)[0], 400)
		self.assertEqual(self.historial()[1]['count'], 0)
		self.assertEqual(self.enviar()[0], 201)  # lo rechazado no consume el turno

	def test_ignora_lo_que_el_dispositivo_no_mide(self):
		self.publicar(mide_co2=False)
		codigo, cuerpo = self.enviar()
		self.assertEqual((codigo, cuerpo['data']['ignoradas'], cuerpo['data']['co2']), (201, ['co2'], None))

	def test_una_medicion_cada_30_segundos_por_dispositivo(self):
		self.publicar(6, 'dv_otro')
		self.assertEqual(self.enviar()[0], 201)
		self.ahora += timedelta(seconds=10)
		self.assertEqual(self.enviar()[0], 429)
		self.assertEqual(self.cabeceras['Retry-After'], '20')
		self.assertEqual(self.enviar(token='dv_otro')[0], 201)
		self.publicar()  # volver a copiar el dispositivo no reinicia el límite
		self.assertEqual(self.enviar()[0], 429)
		self.ahora += timedelta(seconds=20)
		self.assertEqual(self.enviar()[0], 201)
		self.assertEqual(self.historial()[1]['count'], 2)


class HistorialTests(Base):
	def setUp(self):
		super().setUp()
		for _ in range(5):
			self.enviar()
			self.ahora += timedelta(hours=1)
		self.publicar(6, 'dv_otro')
		self.enviar(token='dv_otro')

	def test_paginado_y_mas_recientes_primero(self):
		_, primera = self.historial(page=1, page_size=2)
		_, ultima = self.historial(page=3, page_size=2)
		self.assertEqual((primera['count'], len(primera['results']), len(ultima['results'])), (5, 2, 1))
		self.assertTrue(primera['next'])
		self.assertIsNone(ultima['next'])
		self.assertGreater(primera['results'][0]['fecha_hora'], primera['results'][1]['fecha_hora'])
		self.assertEqual(self.historial(page=4, page_size=2)[1]['results'], [])
		self.assertEqual(self.historial(page_size=1, contar='false')[1]['count'], 1)
		self.assertEqual(self.historial(page=11, page_size=500)[0], 400)

	def test_filtra_por_fechas(self):
		self.assertEqual(self.historial(desde='2027-01-02T19:00:00Z')[1]['count'], 3)
		self.assertEqual(self.historial(desde='2027-01-02', hasta='2027-01-02')[1]['count'], 5)
		self.assertEqual(self.historial(hasta='2027-01-01')[1]['count'], 0)
		self.assertEqual(self.historial(desde='2027-01-03', hasta='2027-01-01')[1]['count'], 0)
		self.assertEqual(self.historial(desde='ayer')[0], 400)

	def test_el_dia_se_cuenta_en_hora_de_ecuador(self):
		self.ahora = datetime(2027, 1, 4, 3, tzinfo=timezone.utc)  # 3 de enero, 22:00 en Ecuador
		self.enviar()
		self.assertEqual(self.historial(desde='2027-01-03', hasta='2027-01-03')[1]['count'], 1)

	def test_solo_con_un_pase_vigente_de_ese_dispositivo(self):
		ruta = '/api/v1/dispositivos/5/mediciones/'
		sin_firma = 'Bearer ' + jwt.encode({'aud': 'iot-lectura', 'sub': '5', 'exp': 9999999999}, None, algorithm='none')
		casos = {
			'': 401, 'Bearer x': 401, 'Bearer a.b.c': 401, f'Device {TOKEN}': 401, sin_firma: 401,
			self.pase('iot-lectura', sub='6'): 403,
			self.pase('iot-lectura', sub='5', minutos=-5): 401,
			self.pase('iot-lectura', sub='5', clave='x' * 40): 401,
			self.pase('iot-interno', sub='5'): 401,
		}
		for autorizacion, esperado in casos.items():
			with self.subTest(autorizacion[:20]):
				self.assertEqual(self.llamar('GET', ruta, autorizacion=autorizacion)[0], esperado)


class InternoTests(Base):
	def test_un_pase_de_lectura_no_sirve_para_administrar(self):
		pase = self.pase('iot-lectura', sub='5')
		for metodo, ruta in (
			('PUT', '/interno/dispositivos/5'), ('POST', '/interno/lecturas'), ('POST', '/interno/dispositivos/5/mediciones'),
		):
			self.assertEqual(self.llamar(metodo, ruta, {}, pase)[0], 401)

	def test_importar_dos_veces_no_duplica_ni_retrocede_la_ultima_lectura(self):
		filas = [{**LECTURA, 'fecha_hora': f'2026-12-26T1{h}:00:00.5Z'} for h in range(10)]
		ruta = '/interno/dispositivos/5/mediciones'
		for _ in range(2):
			codigo, cuerpo = self.llamar('POST', ruta, {'mediciones': filas}, self.pase('iot-interno'))
			self.assertEqual((codigo, cuerpo['data']), (200, {'copiadas': 10}))
		self.assertEqual(self.historial()[1]['count'], 10)
		self.assertEqual(self.lecturas(5), {'5': '2026-12-26T19:00:00.500000Z'})
		self.assertEqual(self.enviar()[0], 201)
		self.llamar('POST', ruta, {'mediciones': filas}, self.pase('iot-interno'))
		self.assertEqual(self.lecturas(5), {'5': '2027-01-02T17:00:00.123456Z'})

	def test_rechaza_datos_mal_formados(self):
		for ruta, metodo, datos in (
			('/interno/dispositivos/5', 'PUT', {'activo': 'si'}), ('/interno/lecturas', 'POST', {'ids': ['5']}),
			('/interno/dispositivos/5/mediciones', 'POST', {'mediciones': [{'temperatura': 20}]}),
			('/interno/dispositivos/5/mediciones', 'POST', {'mediciones': []}),
		):
			self.assertEqual(self.llamar(metodo, ruta, datos, self.pase('iot-interno'))[0], 400)

	def test_salud_y_rutas_desconocidas(self):
		self.assertEqual(self.llamar('GET', '/salud')[0], 200)
		self.assertEqual(self.llamar('GET', '/otra')[0], 404)
		self.assertEqual(self.llamar('DELETE', MEDICIONES)[0], 404)

	def test_exige_una_clave_larga(self):
		with self.assertRaises(RuntimeError):
			ServicioIoT(RepositorioIoT(self.tabla), 'corta')


if __name__ == '__main__':
	unittest.main()
