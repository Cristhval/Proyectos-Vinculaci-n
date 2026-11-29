"""Datos y utilidades compartidas por las pruebas de integración del Módulo 1.

No es un módulo de pruebas (no empieza por ``test``): solo lo importan
``proyectos/tests_integracion_m1.py`` y ``seguimiento/tests_integracion_m1.py``.

La autenticación es la misma que usa el frontend: ``Authorization: Bearer <JWT RS256>``.
El JWT lo firma ``usuarios.tests_utils.token_para`` con una clave de prueba, igual que
lo haría auth-service; la API lo valida con ``SIMPLE_JWT_TEST``.
"""
from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework.test import APITestCase

from proyectos.models import EstadoProyecto, ParticipanteProyecto, Proyecto
from usuarios.models import Carrera, Usuario
from usuarios.tests_utils import SIMPLE_JWT_TEST, token_para

API = '/api/v1'


def crear_perfil(nombre, rol, carrera=None):
	user = User.objects.create(
		username=nombre, email=f'{nombre}@unl.edu.ec', first_name=nombre.capitalize(), last_name='Prueba',
	)
	return Usuario.objects.create(
		user=user, codigo=f'C-{nombre}', documento_identidad=f'D-{nombre}', rol=rol, carrera=carrera,
	)


@override_settings(SIMPLE_JWT=SIMPLE_JWT_TEST)
class BaseM1(APITestCase):
	"""Un usuario por rol, un proyecto del docente y un estudiante participante."""

	def setUp(self):
		self.carrera = Carrera.objects.create(codigo='CIS', nombre='Computación', facultad='Energía')
		self.admin = crear_perfil('admin', 'ADMIN')
		self.coordinador = crear_perfil('coord', 'COORDINADOR')
		self.docente = crear_perfil('docente', 'DOCENTE', self.carrera)
		self.otro_docente = crear_perfil('otrodoc', 'DOCENTE', self.carrera)
		self.estudiante = crear_perfil('est', 'ESTUDIANTE', self.carrera)
		self.estudiante_ajeno = crear_perfil('est2', 'ESTUDIANTE', self.carrera)
		self.directivo = crear_perfil('dir', 'DIRECTIVO')
		self.proyecto = self.crear_proyecto(codigo='PV-2026-01', titulo='Huertos urbanos')
		ParticipanteProyecto.objects.create(proyecto=self.proyecto, usuario=self.estudiante, rol='ESTUDIANTE')

	# --- utilidades -------------------------------------------------------------

	def crear_proyecto(self, responsable=None, estado=EstadoProyecto.BORRADOR, **campos):
		return Proyecto.objects.create(
			responsable=responsable or self.docente, estado=estado, carrera=self.carrera, **campos,
		)

	def como(self, perfil):
		"""Autentica las siguientes peticiones como ``perfil`` (o sin sesión si es None)."""
		if perfil is None:
			self.client.credentials()
		else:
			self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token_para(perfil)}')
		return self.client

	def url_proyecto(self, proyecto=None, accion=''):
		pk = (proyecto or self.proyecto).pk
		return f'{API}/proyectos/{pk}/' + (f'{accion}/' if accion else '')

	@staticmethod
	def resultados(respuesta):
		"""Lista de un listado paginado de DRF."""
		datos = respuesta.data
		return datos['results'] if isinstance(datos, dict) and 'results' in datos else datos

	def ids_listados(self, perfil, url=f'{API}/proyectos/', **params):
		respuesta = self.como(perfil).get(url, {'page_size': 100, **params})
		self.assertEqual(respuesta.status_code, 200, respuesta.data)
		return {item['id'] for item in self.resultados(respuesta)}

	@property
	def todos_los_roles(self):
		return {
			'ADMIN': self.admin, 'COORDINADOR': self.coordinador, 'DOCENTE': self.docente,
			'ESTUDIANTE': self.estudiante, 'DIRECTIVO': self.directivo,
		}
