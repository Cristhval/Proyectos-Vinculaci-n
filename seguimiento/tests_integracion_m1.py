"""M1 · Pruebas de integración de avances y evidencias (HU-15, HU-16 y HU-17).

Mismo esquema que ``proyectos/tests_integracion_m1.py``: JWT Bearer como el frontend,
un criterio de aceptación por prueba y ``@expectedFailure`` + BUG-xx para lo que hoy
no se cumple (ver ``docs/pruebas/m1-informe-pruebas.md``).
"""
import shutil
import tempfile
from decimal import Decimal
from unittest import expectedFailure

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings

from auditoria.models import Auditoria, TipoAccion
from proyectos.m1_fixtures import API, BaseM1
from proyectos.models import Actividad, EstadoActividad, EstadoProyecto, Proyecto

from .models import Alerta, Avance, EstadoAvance, Evidencia

DESCRIPCION_OK = 'Se tomaron diez muestras de suelo en las parcelas norte y sur.'
MEDIA_TEMPORAL = tempfile.mkdtemp(prefix='m1-media-')


@override_settings(MEDIA_ROOT=MEDIA_TEMPORAL)
class BaseSeguimiento(BaseM1):
	@classmethod
	def tearDownClass(cls):
		super().tearDownClass()
		shutil.rmtree(MEDIA_TEMPORAL, ignore_errors=True)

	def setUp(self):
		super().setUp()
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.EN_EJECUCION)
		self.actividad = Actividad.objects.create(
			proyecto=self.proyecto, codigo='A-01', nombre='Diagnóstico del suelo',
			descripcion='Muestreo de parcelas', responsable=self.estudiante,
		)
		self.proyecto_ajeno = self.crear_proyecto(responsable=self.otro_docente, codigo='PV-AJ', titulo='Ajeno')
		self.actividad_ajena = Actividad.objects.create(
			proyecto=self.proyecto_ajeno, codigo='A-01', nombre='Ajena', descripcion='x',
		)

	def registrar_avance(self, perfil=None, actividad=None, **cambios):
		datos = {
			'actividad': (actividad or self.actividad).pk, 'porcentaje_avance': '50.00',
			'descripcion': DESCRIPCION_OK, 'horas_invertidas': '2.5', **cambios,
		}
		return self.como(perfil or self.estudiante).post(f'{API}/avances/', datos, format='json')

	def avance_pendiente(self):
		respuesta = self.registrar_avance()
		self.assertEqual(respuesta.status_code, 201, respuesta.data)
		return Avance.objects.get(pk=respuesta.data['id'])


# --- HU-15: registro de avances --------------------------------------------------------

class HU15RegistroAvancesTests(BaseSeguimiento):
	def test_it_15_1_estudiante_registra_avance_queda_pendiente_y_notifica_al_docente(self):
		respuesta = self.registrar_avance()
		self.assertEqual(respuesta.status_code, 201, respuesta.data)
		avance = Avance.objects.get(pk=respuesta.data['id'])
		self.assertEqual(avance.registrado_por, self.estudiante)
		self.assertEqual(avance.estado, EstadoAvance.PENDIENTE)
		self.assertEqual(avance.horas_invertidas, Decimal('2.5'))
		self.assertTrue(Alerta.objects.filter(usuario=self.docente, proyecto=self.proyecto).exists())
		self.assertTrue(Auditoria.objects.filter(accion=TipoAccion.CREAR, entidad='Avance', entidad_id=avance.pk).exists())

	@expectedFailure  # BUG-13: la API no valida la longitud de la descripción (20-500).
	def test_it_15_2_descripcion_fuera_de_20_a_500_caracteres_400(self):
		for descripcion in ('Muy corto', 'x' * 501):
			self.assertEqual(self.registrar_avance(descripcion=descripcion).status_code, 400, len(descripcion))

	@expectedFailure  # BUG-13: la API acepta horas que no son múltiplos de 0,5.
	def test_it_15_3_horas_en_incrementos_de_0_5_400(self):
		self.assertEqual(self.registrar_avance(horas_invertidas='1.3').status_code, 400)

	@expectedFailure  # BUG-13: la API acepta dificultades sin acciones correctivas.
	def test_it_15_4_dificultades_exigen_acciones_correctivas_400(self):
		respuesta = self.registrar_avance(dificultades='Llovió toda la semana.', acciones_correctivas='')
		self.assertEqual(respuesta.status_code, 400)

	@expectedFailure  # BUG-14: un estudiante registra avances en actividades de proyectos ajenos.
	def test_it_15_5_estudiante_solo_registra_en_sus_actividades_403(self):
		self.assertIn(self.registrar_avance(actividad=self.actividad_ajena).status_code, (400, 403))

	def test_it_15_6_actividad_inexistente_400(self):
		self.assertEqual(self.registrar_avance(actividad=Actividad(pk=999999)).status_code, 400)


# --- HU-16: aprobación de avances ------------------------------------------------------

class HU16AprobacionAvancesTests(BaseSeguimiento):
	def test_it_16_1_docente_ve_autor_fecha_porcentaje_horas_y_dificultades(self):
		avance = self.avance_pendiente()
		respuesta = self.como(self.docente).get(f'{API}/avances/', {'actividad': self.actividad.pk})
		fila = next(a for a in self.resultados(respuesta) if a['id'] == avance.pk)
		for campo in ('registrado_por_nombre', 'fecha_registro', 'porcentaje_avance', 'horas_invertidas', 'dificultades'):
			self.assertIn(campo, fila)

	def test_it_16_2_al_aprobar_se_actualiza_el_progreso_de_la_actividad(self):
		avance = self.avance_pendiente()
		respuesta = self.como(self.docente).post(f'{API}/avances/{avance.pk}/aprobar/')
		self.assertEqual(respuesta.status_code, 200)
		self.actividad.refresh_from_db()
		self.assertEqual(self.actividad.porcentaje_avance, Decimal('50.00'))
		self.assertEqual(self.actividad.estado, EstadoActividad.EN_PROCESO)

	def test_it_16_3_al_rechazar_el_estudiante_ve_el_motivo_y_recibe_notificacion(self):
		avance = self.avance_pendiente()
		motivo = 'Falta adjuntar la fotografía de las muestras.'
		respuesta = self.como(self.docente).post(f'{API}/avances/{avance.pk}/rechazar/', {'motivo': motivo}, format='json')
		self.assertEqual(respuesta.status_code, 200)
		avance.refresh_from_db()
		self.assertEqual((avance.estado, avance.motivo_rechazo), (EstadoAvance.RECHAZADO, motivo))
		alerta = Alerta.objects.filter(usuario=self.estudiante, mensaje='Tu avance fue rechazado').first()
		self.assertIsNotNone(alerta)
		self.assertEqual(alerta.detalle, motivo)

	@expectedFailure  # BUG-15: se puede rechazar sin motivo o con menos de 10 caracteres.
	def test_it_16_4_rechazo_con_motivo_menor_a_10_caracteres_400(self):
		avance = self.avance_pendiente()
		self.assertEqual(self.como(self.docente).post(f'{API}/avances/{avance.pk}/rechazar/', {'motivo': 'Mal'}, format='json').status_code, 400)

	@expectedFailure  # BUG-16: el estudiante aprueba su propio avance.
	def test_it_16_5_estudiante_no_aprueba_avances_403(self):
		avance = self.avance_pendiente()
		self.assertEqual(self.como(self.estudiante).post(f'{API}/avances/{avance.pk}/aprobar/').status_code, 403)

	@expectedFailure  # BUG-17: al aprobar no se notifica al estudiante (solo al rechazar).
	def test_it_16_6_al_aprobar_el_estudiante_recibe_notificacion(self):
		avance = self.avance_pendiente()
		antes = Alerta.objects.filter(usuario=self.estudiante).count()
		self.como(self.docente).post(f'{API}/avances/{avance.pk}/aprobar/')
		self.assertGreater(Alerta.objects.filter(usuario=self.estudiante).count(), antes)

	def test_it_16_7_avance_inexistente_404(self):
		self.assertEqual(self.como(self.docente).post(f'{API}/avances/999999/aprobar/').status_code, 404)


# --- HU-17: carga de evidencias ---------------------------------------------------------

class HU17EvidenciasTests(BaseSeguimiento):
	def subir(self, perfil=None, archivo=None, **cambios):
		datos = {'actividad': self.actividad.pk, 'tipo': 'FOTOGRAFIA', 'titulo': 'Muestras de suelo', **cambios}
		if archivo is not False:
			datos['archivo'] = archivo or SimpleUploadedFile('muestras.jpg', b'\xff\xd8\xff' + b'0' * 1024, content_type='image/jpeg')
		return self.como(perfil or self.estudiante).post(f'{API}/evidencias/', datos, format='multipart')

	def test_it_17_1_avance_con_evidencia_adjunta_multipart(self):
		avance = self.avance_pendiente()
		respuesta = self.subir(avance=avance.pk)
		self.assertEqual(respuesta.status_code, 201, respuesta.data)
		evidencia = Evidencia.objects.get(pk=respuesta.data['id'])
		self.assertTrue(evidencia.archivo.name.startswith('evidencias/'))
		self.assertTrue(evidencia.archivo.storage.exists(evidencia.archivo.name))
		# El avance devuelve su evidencia (lo que muestra la cuadrícula).
		detalle = self.como(self.docente).get(f'{API}/avances/{avance.pk}/').data
		self.assertEqual([e['id'] for e in detalle['evidencias']], [evidencia.pk])
		self.assertTrue(detalle['evidencias'][0]['archivo'])

	def test_it_17_2_los_cinco_tipos_y_el_enlace_con_url(self):
		for tipo in ('FOTOGRAFIA', 'DOCUMENTO', 'VIDEO', 'OTRO'):
			self.assertEqual(self.subir(tipo=tipo).status_code, 201, tipo)
		respuesta = self.subir(archivo=False, tipo='ENLACE', enlace_externo='https://drive.example.org/video')
		self.assertEqual(respuesta.status_code, 201, respuesta.data)
		self.assertEqual(self.subir(archivo=False, tipo='ENLACE', enlace_externo='no-es-url').status_code, 400)

	def test_it_17_3_tipo_invalido_400(self):
		self.assertEqual(self.subir(tipo='AUDIO').status_code, 400)

	@expectedFailure  # BUG-18: la API acepta archivos de más de 10 MB.
	def test_it_17_4_archivo_de_mas_de_10_mb_400(self):
		grande = SimpleUploadedFile('grande.pdf', b'0' * (10 * 1024 * 1024 + 1), content_type='application/pdf')
		self.assertEqual(self.subir(archivo=grande, tipo='DOCUMENTO').status_code, 400)

	def test_it_17_5_admin_elimina_una_evidencia(self):
		evidencia_id = self.subir().data['id']
		self.assertEqual(self.como(self.admin).delete(f'{API}/evidencias/{evidencia_id}/').status_code, 204)
		self.assertTrue(Auditoria.objects.filter(accion=TipoAccion.ELIMINAR, entidad='Evidencia', entidad_id=evidencia_id).exists())

	@expectedFailure  # BUG-19: el autor no puede eliminar su evidencia (la evidencia no guarda autor).
	def test_it_17_6_el_autor_elimina_su_evidencia(self):
		evidencia_id = self.subir().data['id']
		self.assertEqual(self.como(self.estudiante).delete(f'{API}/evidencias/{evidencia_id}/').status_code, 204)

	@expectedFailure  # BUG-19: un coordinador que no es autor ni admin sí puede eliminarla.
	def test_it_17_7_quien_no_es_autor_ni_admin_no_elimina_403(self):
		evidencia_id = self.subir().data['id']
		self.assertEqual(self.como(self.coordinador).delete(f'{API}/evidencias/{evidencia_id}/').status_code, 403)

	def test_it_17_8_sin_sesion_no_se_sube_401(self):
		self.como(None)
		respuesta = self.client.post(f'{API}/evidencias/', {'actividad': self.actividad.pk, 'tipo': 'OTRO', 'titulo': 'x'}, format='multipart')
		self.assertEqual(respuesta.status_code, 401)
