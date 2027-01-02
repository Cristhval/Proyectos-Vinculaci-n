"""La API con las mediciones en el servicio IoT de AWS (IOT_PROVEEDOR=aws).

El servicio se sustituye por un doble; sus propias pruebas están en servicio_iot/tests/.
"""
import io
import urllib.error
from datetime import timedelta
from unittest.mock import patch

import jwt
from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import override_settings
from django.utils import timezone

from auditoria.models import Auditoria
from proyectos.models import Proyecto

from .models import DispositivoIoT, Medicion
from .servicio_mediciones import ServicioAWS
from .tests import BaseIoT

CLAVE = 'clave-de-prueba-de-mas-de-32-caracteres'
URL = 'https://iot.prueba'
AWS = {'IOT_PROVEEDOR': 'aws', 'IOT_SERVICIO_URL': URL, 'IOT_SERVICIO_CLAVE': CLAVE}


class ServicioDoble:
	"""Registra lo que se le pide y responde lo indicado en ``datos``."""

	def __init__(self):
		self.peticiones, self.codigo, self.datos, self.cabeceras = [], 200, {}, {}

	def __call__(self, metodo, ruta, datos, autorizacion):
		self.peticiones.append((metodo, ruta, datos, autorizacion))
		return self.codigo, {'success': self.codigo < 400, 'message': '', 'data': self.datos}, self.cabeceras

	def publicados(self):
		return [datos for metodo, _, datos, _ in self.peticiones if metodo == 'PUT']


class ServicioAWSTests(BaseIoT):
	def setUp(self):
		super().setUp()
		cache.clear()
		self.doble = ServicioDoble()
		for contexto in (override_settings(**AWS), patch.object(ServicioAWS, '_peticion', side_effect=self.doble)):
			contexto.__enter__()
			self.addCleanup(contexto.__exit__, None, None, None)
		self.dispositivo, self.token = self.registrado()

	def caida(self):
		self.doble.codigo = 500

	def test_registrar_copia_el_hash_y_nunca_el_token(self):
		metodo, ruta, datos, autorizacion = self.doble.peticiones[0]
		self.assertEqual((metodo, ruta), ('PUT', f'/interno/dispositivos/{self.dispositivo.pk}'))
		self.assertEqual(datos, {
			'token_hash': self.dispositivo.token_hash, 'activo': True, 'monitoreo_activo': True,
			'mide_temperatura': True, 'mide_humedad': True, 'mide_co2': True,
		})
		self.assertNotIn(self.token, str(self.doble.peticiones))
		jwt.decode(autorizacion.split()[1], CLAVE, algorithms=['HS256'], audience='iot-interno')

	def test_baja_regenerar_y_monitoreo_se_copian(self):
		self.client.post(self.url(self.dispositivo, 'regenerar-token'))
		self.dispositivo.refresh_from_db()
		self.assertEqual(self.doble.publicados()[-1]['token_hash'], self.dispositivo.token_hash)
		self.client.post(f'/api/v1/proyectos/{self.proyecto.pk}/monitoreo/', {'activo': False}, format='json')
		self.assertFalse(self.doble.publicados()[-1]['monitoreo_activo'])
		self.client.post(self.url(self.dispositivo, 'baja'))
		self.assertEqual((self.doble.publicados()[-1]['activo'], self.doble.publicados()[-1]['token_hash']), (False, ''))

	def test_editar_el_nombre_no_llama_al_servicio(self):
		self.client.patch(self.url(self.dispositivo), {'nombre': 'Otro'}, format='json')
		self.assertEqual(len(self.doble.publicados()), 1)

	def test_si_el_servicio_no_responde_no_cambia_nada(self):
		self.caida()
		auditorias = Auditoria.objects.count()
		for ruta, datos in (
			(self.url(self.dispositivo, 'baja'), {}), (self.url(self.dispositivo, 'regenerar-token'), {}),
			(f'/api/v1/proyectos/{self.proyecto.pk}/monitoreo/', {'activo': False}),
			(self.url_lista, {'identificador': 'otro', 'nombre': 'Otro'}),
		):
			self.assertEqual(self.client.post(ruta, datos, format='json').status_code, 503, ruta)
		actual = DispositivoIoT.objects.get()
		self.assertEqual((actual.activo, actual.token_hash), (True, self.dispositivo.token_hash))
		self.assertTrue(Proyecto.objects.get(pk=self.proyecto.pk).monitoreo_activo)
		self.assertEqual(Auditoria.objects.count(), auditorias)

	def test_la_ultima_lectura_viene_del_servicio(self):
		self.doble.datos = {str(self.dispositivo.pk): timezone.now().isoformat()}
		for ruta in (self.url_lista, self.url(self.dispositivo)):
			datos = self.client.get(ruta).data['data']
			datos = datos[0] if isinstance(datos, list) else datos
			self.assertEqual(datos['estado_conexion'], 'EN_LINEA')
		self.caida()
		respuesta = self.client.get(self.url_lista)  # sin el servicio, la lista se sigue viendo
		self.assertEqual((respuesta.status_code, respuesta.data['data'][0]['estado_conexion']), (200, 'PENDIENTE'))

	def test_el_pase_de_lectura_es_solo_para_quien_ve_el_proyecto(self):
		ruta = self.url(self.dispositivo) + 'mediciones/acceso/'
		for perfil, codigo in (
			(self.docente, 200), (self.estudiante, 200), (self.directivo, 200),
			(self.otro_docente, 403), (self.estudiante_ajeno, 403),
		):
			self.como(perfil)
			self.assertEqual(self.client.get(ruta).status_code, codigo, perfil)
		self.como(self.docente)
		datos = self.client.get(ruta).data['data']
		self.assertEqual(datos['url'], f'{URL}/api/v1/dispositivos/{self.dispositivo.pk}/mediciones/')
		pase = jwt.decode(datos['token'], CLAVE, algorithms=['HS256'], audience='iot-lectura')
		self.assertEqual(pase['sub'], str(self.dispositivo.pk))
		self.assertEqual(self.client.get(self.url(self.dispositivo) + 'mediciones/').status_code, 410)

	def test_reenvia_al_equipo_que_aun_apunta_a_esta_api(self):
		self.doble.codigo, self.doble.cabeceras = 429, {'Retry-After': '12'}
		self.client.credentials(HTTP_AUTHORIZATION=f'Device {self.token}')
		respuesta = self.client.post('/api/v1/iot/mediciones/', {'temperatura': 20}, format='json')
		self.assertEqual((respuesta.status_code, respuesta['Retry-After']), (429, '12'))
		self.assertEqual(self.doble.peticiones[-1][2:], ({'temperatura': 20}, f'Device {self.token}'))
		self.assertEqual(Medicion.objects.count(), 0)

	def test_borrar_el_proyecto_desactiva_el_equipo_aunque_falle(self):
		self.caida()
		self.proyecto.delete()
		self.assertFalse(self.doble.publicados()[-1]['activo'])

	def test_exportar_copia_el_historial_por_lotes_y_avisa_si_falla(self):
		ahora = timezone.now()
		Medicion.objects.bulk_create(
			Medicion(dispositivo=self.dispositivo, temperatura=20, fecha_hora=ahora + timedelta(minutes=i))
			for i in range(501)
		)
		self.doble.peticiones.clear()
		call_command('exportar_iot', simular=True, stdout=io.StringIO())
		self.assertEqual(self.doble.peticiones, [])
		call_command('exportar_iot', stdout=io.StringIO())
		lotes = [len(datos['mediciones']) for metodo, _, datos, _ in self.doble.peticiones if metodo == 'POST']
		self.assertEqual(lotes, [500, 1])
		self.caida()
		with self.assertRaises(CommandError):
			call_command('exportar_iot', stdout=io.StringIO(), stderr=io.StringIO())


class SinServicioTests(BaseIoT):
	def test_con_el_proveedor_propio_la_web_lee_de_esta_api(self):
		dispositivo, _ = self.registrado()
		datos = self.client.get(self.url(dispositivo) + 'mediciones/acceso/').data['data']
		self.assertIsNone(datos['url'])
		salida = io.StringIO()
		call_command('exportar_iot', stdout=salida)
		self.assertIn('nada que copiar', salida.getvalue())

	@override_settings(**AWS)
	def test_sin_conexion_con_aws_responde_503(self):
		with patch('urllib.request.urlopen', side_effect=urllib.error.URLError('sin red')):
			self.assertEqual(self.registrar().status_code, 503)
		self.assertFalse(DispositivoIoT.objects.exists())
