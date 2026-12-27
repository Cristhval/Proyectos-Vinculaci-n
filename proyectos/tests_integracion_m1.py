"""M1 · Pruebas de integración frontend-backend de proyectos (HU-08 a HU-14, HU-18, HU-24).

Cada prueba recorre la API como lo hace el frontend (``/api/v1/...`` con JWT Bearer)
y verifica el criterio de aceptación de la HU indicada en su nombre: ``test_it_<HU>_<n>_...``.

Las pruebas marcadas con ``@expectedFailure`` describen el comportamiento que pide la HU
y hoy FALLAN por un bug documentado en ``docs/pruebas/m1-informe-pruebas.md`` (BUG-xx).
No se corrigió la lógica de negocio. Cuando se arregle el bug, la prueba saldrá como
"unexpected success" y bastará con quitar el decorador.
"""
from datetime import date, timedelta
from unittest import expectedFailure

from django.core.cache import cache
from django.core.management import call_command

from auditoria.models import Auditoria, TipoAccion
from iot.models import DispositivoIoT, Medicion
from proyectos.models import Actividad, EstadoActividad, EstadoProyecto, ParticipanteProyecto, Proyecto
from seguimiento.models import Alerta

from .m1_fixtures import API, BaseM1

DATOS_PROYECTO = {
	'titulo': 'Riego por goteo comunitario',
	'tipo': 'VINCULACION',
	'prioridad': 'ALTA',
	'resumen': 'Sistema de riego para huertos familiares.',
	'fecha_inicio': '2026-12-01',
	'fecha_fin_planificada': '2027-06-30',
}


# --- HU-08: consulta y filtrado -------------------------------------------------

class HU08ConsultaProyectosTests(BaseM1):
	def setUp(self):
		super().setUp()
		self.otro = self.crear_proyecto(
			responsable=self.otro_docente, codigo='PV-2026-02', titulo='Agua segura', tipo='INVESTIGACION',
			estado=EstadoProyecto.EN_EJECUCION, monitoreo_activo=True,
		)

	def test_it_08_1_la_tabla_trae_codigo_titulo_tipo_estado_responsable_fechas_y_monitoreo(self):
		respuesta = self.como(self.admin).get(f'{API}/proyectos/')
		self.assertEqual(respuesta.status_code, 200)
		fila = next(p for p in self.resultados(respuesta) if p['id'] == self.proyecto.pk)
		for campo in ('codigo', 'titulo', 'tipo', 'estado', 'responsable_nombre', 'fecha_inicio',
					  'fecha_fin_planificada', 'monitoreo_activo'):
			self.assertIn(campo, fila)

	def test_it_08_2_busca_por_titulo_o_codigo_y_filtra_por_estado_y_tipo(self):
		self.assertEqual(self.ids_listados(self.admin, search='Agua'), {self.otro.pk})
		self.assertEqual(self.ids_listados(self.admin, search='PV-2026-01'), {self.proyecto.pk})
		self.assertEqual(self.ids_listados(self.admin, estado='EN_EJECUCION'), {self.otro.pk})
		self.assertEqual(self.ids_listados(self.admin, tipo='VINCULACION'), {self.proyecto.pk})

	@expectedFailure  # BUG-08: el filtro monitoreo_activo se ignora y devuelve todos los proyectos.
	def test_it_08_3_filtra_por_indicador_de_monitoreo(self):
		self.assertEqual(self.ids_listados(self.admin, monitoreo_activo='true'), {self.otro.pk})

	def test_it_08_4_visibilidad_por_rol(self):
		todos = {self.proyecto.pk, self.otro.pk}
		self.assertEqual(self.ids_listados(self.estudiante), {self.proyecto.pk})
		self.assertEqual(self.ids_listados(self.estudiante_ajeno), set())
		self.assertEqual(self.ids_listados(self.docente), {self.proyecto.pk})
		for perfil in (self.coordinador, self.directivo, self.admin):
			self.assertEqual(self.ids_listados(perfil), todos, perfil.rol)


# --- HU-09: creación ----------------------------------------------------------------

class HU09CreacionProyectoTests(BaseM1):
	def crear(self, perfil, **cambios):
		datos = {**DATOS_PROYECTO, 'responsable_id': self.docente.pk, 'carreras_ids': [self.carrera.pk], **cambios}
		return self.como(perfil).post(f'{API}/proyectos/', datos, format='json')

	def test_it_09_1_docente_crea_borrador_con_codigo_y_lo_ve_en_su_lista(self):
		respuesta = self.crear(self.docente)
		self.assertEqual(respuesta.status_code, 201, respuesta.data)
		proyecto = Proyecto.objects.get(pk=respuesta.data['id'])
		self.assertEqual(proyecto.estado, EstadoProyecto.BORRADOR)
		self.assertTrue(proyecto.codigo.startswith('PRJ-'))
		self.assertIn(proyecto.pk, self.ids_listados(self.docente))
		# El marco lógico nace con sus filas por nivel (paso 4 del formulario).
		self.assertTrue(proyecto.marco_logico.exists())

	def test_it_09_2_crear_queda_en_la_auditoria(self):
		respuesta = self.crear(self.docente)
		self.assertTrue(Auditoria.objects.filter(
			accion=TipoAccion.CREAR, entidad='Proyecto', entidad_id=respuesta.data['id'], usuario=self.docente,
		).exists())

	def test_it_09_3_coordinador_y_estudiante_no_crean_403(self):
		for perfil in (self.coordinador, self.estudiante):
			self.assertEqual(self.crear(perfil).status_code, 403, perfil.rol)

	def test_it_09_4_sin_titulo_400(self):
		respuesta = self.crear(self.docente, titulo='')
		self.assertEqual(respuesta.status_code, 400)
		self.assertIn('titulo', respuesta.data)

	def test_it_09_5_tipo_invalido_400(self):
		self.assertEqual(self.crear(self.docente, tipo='NO_EXISTE').status_code, 400)

	@expectedFailure  # BUG-03: el docente puede crear un proyecto a nombre de otro docente.
	def test_it_09_6_docente_no_crea_proyectos_a_nombre_de_otro(self):
		respuesta = self.crear(self.docente, responsable_id=self.otro_docente.pk)
		self.assertIn(respuesta.status_code, (400, 403))


# --- HU-10: detalle -------------------------------------------------------------------

class HU10DetalleProyectoTests(BaseM1):
	def test_it_10_1_detalle_con_encabezado_fechas_presupuesto_y_pestanas(self):
		respuesta = self.como(self.estudiante).get(self.url_proyecto())
		self.assertEqual(respuesta.status_code, 200)
		for campo in ('titulo', 'codigo', 'responsable_nombre', 'carrera_nombre', 'tipo', 'estado', 'prioridad',
					  'fecha_inicio', 'fecha_fin_planificada', 'presupuesto_aprobado', 'imagen_portada',
					  'actividades', 'participantes', 'monitoreo_activo'):
			self.assertIn(campo, respuesta.data)

	def test_it_10_2_estudiante_ajeno_no_ve_el_detalle_404(self):
		self.assertEqual(self.como(self.estudiante_ajeno).get(self.url_proyecto()).status_code, 404)

	def test_it_10_3_proyecto_inexistente_404(self):
		self.assertEqual(self.como(self.admin).get(f'{API}/proyectos/999999/').status_code, 404)


# --- HU-11: edición en borrador ---------------------------------------------------------

class HU11EdicionProyectoTests(BaseM1):
	def editar(self, perfil, proyecto=None, **datos):
		return self.como(perfil).patch(self.url_proyecto(proyecto), datos or {'titulo': 'Título corregido'}, format='json')

	def test_it_11_1_responsable_y_admin_editan_borrador_y_queda_en_auditoria(self):
		for perfil in (self.docente, self.admin):
			respuesta = self.editar(perfil, titulo=f'Editado por {perfil.rol}')
			self.assertEqual(respuesta.status_code, 200, respuesta.data)
			self.proyecto.refresh_from_db()
			self.assertEqual(self.proyecto.titulo, f'Editado por {perfil.rol}')
			self.assertTrue(Auditoria.objects.filter(
				accion=TipoAccion.ACTUALIZAR, entidad='Proyecto', entidad_id=self.proyecto.pk, usuario=perfil,
			).exists())

	def test_it_11_2_coordinador_y_estudiante_no_editan_403(self):
		for perfil in (self.coordinador, self.estudiante):
			self.assertEqual(self.editar(perfil).status_code, 403, perfil.rol)

	def test_it_11_3_otro_docente_no_edita_un_proyecto_ajeno(self):
		self.assertIn(self.editar(self.otro_docente).status_code, (403, 404))
		self.proyecto.refresh_from_db()
		self.assertEqual(self.proyecto.titulo, 'Huertos urbanos')

	@expectedFailure  # BUG-02: el Directivo puede editar cualquier proyecto.
	def test_it_11_4_directivo_no_edita_proyectos_ajenos(self):
		self.assertIn(self.editar(self.directivo).status_code, (403, 404))

	@expectedFailure  # BUG-04: un proyecto En revisión (o posterior) se sigue pudiendo editar.
	def test_it_11_5_proyecto_en_revision_no_se_edita(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.EN_REVISION)
		self.assertIn(self.editar(self.docente).status_code, (400, 403))

	@expectedFailure  # BUG-01: el responsable se aprueba solo enviando "estado" en el PATCH.
	def test_it_11_6_el_estado_no_se_cambia_por_patch(self):
		self.editar(self.docente, estado=EstadoProyecto.APROBADO)
		self.proyecto.refresh_from_db()
		self.assertEqual(self.proyecto.estado, EstadoProyecto.BORRADOR)


# --- Eliminación (CRUD) ---------------------------------------------------------------

class EliminacionProyectoTests(BaseM1):
	def test_it_crud_1_coordinador_y_admin_eliminan_y_queda_en_auditoria(self):
		for perfil in (self.coordinador, self.admin):
			proyecto = self.crear_proyecto(codigo=f'DEL-{perfil.rol}', titulo='Borrar')
			respuesta = self.como(perfil).delete(self.url_proyecto(proyecto))
			self.assertEqual(respuesta.status_code, 204, perfil.rol)
			self.assertFalse(Proyecto.objects.filter(pk=proyecto.pk).exists())
			self.assertTrue(Auditoria.objects.filter(
				accion=TipoAccion.ELIMINAR, entidad='Proyecto', entidad_id=proyecto.pk,
			).exists())

	def test_it_crud_2_docente_estudiante_y_directivo_no_eliminan_403(self):
		for perfil in (self.docente, self.estudiante, self.directivo):
			self.assertEqual(self.como(perfil).delete(self.url_proyecto()).status_code, 403, perfil.rol)
		self.assertTrue(Proyecto.objects.filter(pk=self.proyecto.pk).exists())


# --- HU-12: revisión y cambio de estado --------------------------------------------------

class HU12FlujoEstadosTests(BaseM1):
	def accion(self, perfil, accion, proyecto=None, **datos):
		return self.como(perfil).post(self.url_proyecto(proyecto, accion), datos, format='json')

	def estado(self):
		self.proyecto.refresh_from_db()
		return self.proyecto.estado

	def test_it_12_1_docente_envia_a_revision_y_se_notifica_a_coordinacion(self):
		respuesta = self.accion(self.docente, 'enviar-revision')
		self.assertEqual(respuesta.status_code, 200, respuesta.data)
		self.assertEqual(self.estado(), EstadoProyecto.EN_REVISION)
		self.assertTrue(Alerta.objects.filter(usuario=self.coordinador, proyecto=self.proyecto).exists())

	def test_it_12_2_coordinador_aprueba_con_auditoria_y_notificacion(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.EN_REVISION)
		respuesta = self.accion(self.coordinador, 'aprobar')
		self.assertEqual(respuesta.status_code, 200, respuesta.data)
		self.assertEqual(respuesta.data['data']['estado'], EstadoProyecto.APROBADO)
		self.assertEqual(self.estado(), EstadoProyecto.APROBADO)
		self.assertTrue(Auditoria.objects.filter(
			accion=TipoAccion.APROBAR, entidad='Proyecto', entidad_id=self.proyecto.pk, usuario=self.coordinador,
		).exists())
		self.assertTrue(Alerta.objects.filter(usuario=self.docente, proyecto=self.proyecto).exists())

	def test_it_12_3_coordinador_rechaza_y_vuelve_a_borrador(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.EN_REVISION)
		respuesta = self.accion(self.coordinador, 'rechazar', motivo='Falta el presupuesto detallado.')
		self.assertEqual(respuesta.status_code, 200)
		self.assertEqual(self.estado(), EstadoProyecto.BORRADOR)
		self.assertTrue(Auditoria.objects.filter(accion=TipoAccion.RECHAZAR, entidad_id=self.proyecto.pk).exists())

	def test_it_12_4_no_se_aprueba_un_borrador_400(self):
		self.assertEqual(self.accion(self.coordinador, 'aprobar').status_code, 400)
		self.assertEqual(self.estado(), EstadoProyecto.BORRADOR)

	@expectedFailure  # BUG-05: cualquier usuario que ve el proyecto puede aprobarlo (incluido su responsable).
	def test_it_12_5_solo_coordinacion_aprueba_responsable_y_estudiante_403(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.EN_REVISION)
		for perfil in (self.docente, self.estudiante):
			self.assertEqual(self.accion(perfil, 'aprobar').status_code, 403, perfil.rol)
		self.assertEqual(self.estado(), EstadoProyecto.EN_REVISION)

	def test_it_12_6_responsable_inicia_suspende_reanuda_y_finaliza(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.APROBADO)
		for accion, esperado in (('iniciar-ejecucion', EstadoProyecto.EN_EJECUCION),
								 ('suspender', EstadoProyecto.EN_SUSPENSION),
								 ('reanudar', EstadoProyecto.EN_EJECUCION),
								 ('finalizar', EstadoProyecto.FINALIZADO)):
			respuesta = self.accion(self.docente, accion)
			self.assertEqual(respuesta.status_code, 200, (accion, respuesta.data))
			self.assertEqual(self.estado(), esperado)

	def test_it_12_7_admin_cierra_y_cancela(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.FINALIZADO)
		self.assertEqual(self.accion(self.admin, 'cerrar').status_code, 200)
		self.assertEqual(self.estado(), EstadoProyecto.CERRADO)
		otro = self.crear_proyecto(codigo='PV-CAN', titulo='Cancelable')
		self.assertEqual(self.accion(self.admin, 'cancelar', otro).status_code, 200)

	@expectedFailure  # BUG-06: el responsable (y el coordinador) también pueden cerrar o cancelar.
	def test_it_12_8_solo_admin_cierra_o_cancela(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.FINALIZADO)
		for perfil in (self.docente, self.coordinador):
			self.assertEqual(self.accion(perfil, 'cerrar').status_code, 403, perfil.rol)
			self.assertEqual(self.accion(perfil, 'cancelar').status_code, 403, perfil.rol)
		self.assertEqual(self.estado(), EstadoProyecto.FINALIZADO)

	@expectedFailure  # BUG-07: iniciar, suspender, reanudar, cerrar y cancelar no notifican a nadie.
	def test_it_12_9_cada_cambio_de_estado_genera_notificacion(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.APROBADO)
		antes = Alerta.objects.count()
		self.accion(self.docente, 'iniciar-ejecucion')
		self.assertGreater(Alerta.objects.count(), antes)

	def test_it_12_10_cada_cambio_de_estado_queda_en_auditoria(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.APROBADO)
		self.accion(self.docente, 'iniciar-ejecucion')
		self.assertTrue(Auditoria.objects.filter(entidad='Proyecto', entidad_id=self.proyecto.pk, usuario=self.docente).exists())


# --- HU-13: participantes -------------------------------------------------------------------

class HU13ParticipantesTests(BaseM1):
	def test_it_13_1_responsable_agrega_estudiante_y_este_ve_el_proyecto(self):
		self.assertNotIn(self.proyecto.pk, self.ids_listados(self.estudiante_ajeno))
		respuesta = self.como(self.docente).post(f'{API}/participantes/', {
			'proyecto': self.proyecto.pk, 'usuario': self.estudiante_ajeno.pk, 'rol': 'ESTUDIANTE',
			'horas_comprometidas': '40.0', 'estado': 'ACTIVO',
		}, format='json')
		self.assertEqual(respuesta.status_code, 201, respuesta.data)
		self.assertIn(self.proyecto.pk, self.ids_listados(self.estudiante_ajeno))
		detalle = self.como(self.docente).get(self.url_proyecto()).data
		self.assertIn(self.estudiante_ajeno.pk, [p['usuario'] for p in detalle['participantes']])

	def test_it_13_2_estudiante_no_agrega_participantes_403(self):
		respuesta = self.como(self.estudiante).post(f'{API}/participantes/', {
			'proyecto': self.proyecto.pk, 'usuario': self.estudiante_ajeno.pk, 'rol': 'ESTUDIANTE',
		}, format='json')
		self.assertEqual(respuesta.status_code, 403)


# --- HU-14: actividades --------------------------------------------------------------------

class HU14ActividadesTests(BaseM1):
	def crear_actividad(self, perfil, proyecto=None, **cambios):
		datos = {
			'proyecto': (proyecto or self.proyecto).pk, 'codigo': 'A-01', 'nombre': 'Diagnóstico del suelo',
			'descripcion': 'Tomar muestras de suelo en las parcelas.', 'responsable': self.estudiante.pk,
			'fecha_inicio': '2026-12-01', 'fecha_fin': '2026-12-15', **cambios,
		}
		return self.como(perfil).post(f'{API}/actividades/', datos, format='json')

	def test_it_14_1_responsable_crea_actividad_y_se_ve_en_el_detalle(self):
		respuesta = self.crear_actividad(self.docente)
		self.assertEqual(respuesta.status_code, 201, respuesta.data)
		self.assertEqual(respuesta.data['estado'], EstadoActividad.PENDIENTE)
		detalle = self.como(self.estudiante).get(self.url_proyecto()).data
		self.assertEqual([a['codigo'] for a in detalle['actividades']], ['A-01'])
		# Se notifica al estudiante responsable de la actividad.
		self.assertTrue(Alerta.objects.filter(usuario=self.estudiante, proyecto=self.proyecto).exists())

	def test_it_14_2_estudiante_y_directivo_no_crean_actividades_403(self):
		for perfil in (self.estudiante, self.directivo):
			self.assertEqual(self.crear_actividad(perfil).status_code, 403, perfil.rol)

	def test_it_14_3_codigo_repetido_en_el_proyecto_400(self):
		self.crear_actividad(self.docente)
		self.assertEqual(self.crear_actividad(self.docente).status_code, 400)

	def test_it_14_4_responsable_edita_la_actividad(self):
		actividad_id = self.crear_actividad(self.docente).data['id']
		respuesta = self.como(self.docente).patch(f'{API}/actividades/{actividad_id}/', {'estado': 'EN_PROCESO'}, format='json')
		self.assertEqual(respuesta.status_code, 200)
		self.assertEqual(Actividad.objects.get(pk=actividad_id).estado, EstadoActividad.EN_PROCESO)

	@expectedFailure  # BUG-09: cualquier docente crea actividades en proyectos que no son suyos.
	def test_it_14_5_otro_docente_no_crea_actividades_en_proyecto_ajeno(self):
		self.assertIn(self.crear_actividad(self.otro_docente).status_code, (403, 404))

	@expectedFailure  # BUG-10: el docente responsable no puede eliminar sus actividades (solo coord/admin).
	def test_it_14_6_responsable_elimina_la_actividad(self):
		actividad_id = self.crear_actividad(self.docente).data['id']
		self.assertEqual(self.como(self.docente).delete(f'{API}/actividades/{actividad_id}/').status_code, 204)

	@expectedFailure  # BUG-11: nada pasa a "Atrasada" una actividad vencida (ni el comando generar_alertas).
	def test_it_14_7_actividad_vencida_pasa_a_atrasada(self):
		actividad = Actividad.objects.create(
			proyecto=self.proyecto, codigo='A-99', nombre='Vencida', descripcion='x',
			fecha_fin=date.today() - timedelta(days=3), estado=EstadoActividad.PENDIENTE,
		)
		call_command('generar_alertas', verbosity=0)
		self.como(self.docente).get(f'{API}/actividades/{actividad.pk}/')
		actividad.refresh_from_db()
		self.assertEqual(actividad.estado, EstadoActividad.ATRASADA)


# --- HU-18: monitoreo ambiental ON/OFF de punta a punta ---------------------------------------

class HU18MonitoreoIntegracionTests(BaseM1):
	"""Complementa ``proyectos/tests_monitoreo.py`` (12 pruebas unitarias del endpoint)
	con el recorrido completo que hace el frontend y su efecto en el Módulo 2."""

	def setUp(self):
		super().setUp()
		cache.clear()  # el throttle de mediciones usa la caché
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.APROBADO)

	def cambiar(self, perfil, activo):
		return self.como(perfil).post(self.url_proyecto(accion='monitoreo'), {'activo': activo}, format='json')

	def monitoreo_en_detalle_y_lista(self, perfil):
		detalle = self.como(perfil).get(self.url_proyecto()).data['monitoreo_activo']
		fila = next(p for p in self.resultados(self.client.get(f'{API}/proyectos/')) if p['id'] == self.proyecto.pk)
		return detalle, fila['monitoreo_activo']

	def test_it_18_1_responsable_activa_y_se_refleja_en_detalle_y_lista(self):
		respuesta = self.cambiar(self.docente, True)
		self.assertEqual(respuesta.status_code, 200, respuesta.data)
		self.assertEqual(respuesta.data['data'], {'id': self.proyecto.pk, 'monitoreo_activo': True})
		self.assertEqual(self.monitoreo_en_detalle_y_lista(self.docente), (True, True))
		self.assertEqual(self.monitoreo_en_detalle_y_lista(self.estudiante), (True, True))

	def test_it_18_2_coordinador_y_admin_activan_y_desactivan(self):
		for perfil, activo in ((self.coordinador, True), (self.coordinador, False), (self.admin, True), (self.admin, False)):
			self.assertEqual(self.cambiar(perfil, activo).status_code, 200, (perfil.rol, activo))
			self.assertEqual(self.monitoreo_en_detalle_y_lista(perfil)[0], activo)

	def test_it_18_3_estudiante_directivo_y_otro_docente_reciben_403(self):
		for perfil in (self.estudiante, self.directivo, self.otro_docente):
			respuesta = self.cambiar(perfil, True)
			self.assertEqual(respuesta.status_code, 403, perfil.rol)
			self.assertFalse(respuesta.data['success'])
		self.assertEqual(self.monitoreo_en_detalle_y_lista(self.admin), (False, False))

	def test_it_18_4_cada_cambio_genera_auditoria_y_notificacion(self):
		self.cambiar(self.coordinador, True)
		self.cambiar(self.coordinador, False)
		registros = Auditoria.objects.filter(accion=TipoAccion.MONITOREO, entidad_id=self.proyecto.pk).order_by('creado_en')
		self.assertEqual([r.detalle['nuevo'] for r in registros], [True, False])
		self.assertTrue(all(r.usuario == self.coordinador for r in registros))
		# El responsable recibe la notificación de lo que hizo el coordinador.
		self.assertEqual(Alerta.objects.filter(usuario=self.docente, proyecto=self.proyecto).count(), 2)

	def test_it_18_5_con_off_no_acepta_mediciones_y_conserva_el_historial(self):
		self.cambiar(self.docente, True)
		registro = self.como(self.docente).post(self.url_proyecto(accion='dispositivos'), {
			'identificador': 'esp32-it-18', 'nombre': 'Sensor parcela', 'descripcion': '',
		}, format='json')
		self.assertEqual(registro.status_code, 201, registro.data)
		dispositivo = DispositivoIoT.objects.get(pk=registro.data['data']['dispositivo']['id'])
		token = registro.data['data']['token']

		esp32 = self.client_class()
		esp32.credentials(HTTP_AUTHORIZATION=f'Device {token}')
		lectura = {'temperatura': 21.0, 'humedad': 55, 'co2': 500}
		self.assertEqual(esp32.post(f'{API}/iot/mediciones/', lectura, format='json').status_code, 201)

		self.assertEqual(self.cambiar(self.docente, False).status_code, 200)
		cache.clear()  # que el rechazo no sea por el throttle de 30 s
		self.assertEqual(esp32.post(f'{API}/iot/mediciones/', lectura, format='json').status_code, 403)

		self.assertEqual(Medicion.objects.filter(dispositivo=dispositivo).count(), 1)
		historial = self.como(self.docente).get(f'{API}/dispositivos/{dispositivo.pk}/mediciones/')
		self.assertEqual(historial.status_code, 200)

	def test_it_18_6_no_se_activa_en_borrador_400_con_mensaje(self):
		Proyecto.objects.filter(pk=self.proyecto.pk).update(estado=EstadoProyecto.BORRADOR)
		respuesta = self.cambiar(self.docente, True)
		self.assertEqual(respuesta.status_code, 400)
		self.assertIn('aprobados o en ejecución', respuesta.data['message'])

	def test_it_18_7_errores_400_404_401(self):
		respuesta = self.como(self.docente).post(self.url_proyecto(accion='monitoreo'), {'activo': 'si'}, format='json')
		self.assertEqual(respuesta.status_code, 400)
		self.assertEqual(self.como(self.admin).post(f'{API}/proyectos/999999/monitoreo/', {'activo': True}, format='json').status_code, 404)
		self.assertEqual(self.como(None).post(self.url_proyecto(accion='monitoreo'), {'activo': True}, format='json').status_code, 401)


# --- HU-24: auditoría -----------------------------------------------------------------------

class HU24AuditoriaTests(BaseM1):
	URL = f'{API}/auditoria/registros/'

	def setUp(self):
		super().setUp()
		self.como(self.docente).patch(self.url_proyecto(), {'titulo': 'Cambio auditado'}, format='json')

	def test_it_24_1_admin_ve_usuario_accion_entidad_detalle_fecha_e_ip(self):
		respuesta = self.como(self.admin).get(self.URL, {'entidad': 'Proyecto', 'accion': 'ACTUALIZAR'})
		self.assertEqual(respuesta.status_code, 200)
		registro = self.resultados(respuesta)[0]
		for campo in ('usuario', 'accion', 'entidad', 'entidad_id', 'detalle', 'creado_en', 'ip_address'):
			self.assertIn(campo, registro)
		self.assertEqual(registro['entidad_id'], self.proyecto.pk)

	def test_it_24_2_filtra_por_usuario_accion_entidad_y_fechas(self):
		hoy = date.today().isoformat()
		respuesta = self.como(self.admin).get(self.URL, {
			'usuario': self.docente.pk, 'accion': 'ACTUALIZAR', 'entidad': 'Proyecto',
			'fecha_desde': hoy, 'fecha_hasta': hoy,
		})
		self.assertEqual(respuesta.status_code, 200)
		self.assertGreaterEqual(len(self.resultados(respuesta)), 1)
		manana = (date.today() + timedelta(days=1)).isoformat()
		self.assertEqual(len(self.resultados(self.client.get(self.URL, {'fecha_desde': manana}))), 0)

	@expectedFailure  # BUG-12: cualquier usuario autenticado lee toda la auditoría (incluidas las IP).
	def test_it_24_3_solo_el_administrador_accede_403(self):
		for perfil in (self.estudiante, self.docente, self.coordinador, self.directivo):
			self.assertEqual(self.como(perfil).get(self.URL).status_code, 403, perfil.rol)


# --- Sesión: 401 sin token o con token inválido ------------------------------------------------

class SesionRequeridaTests(BaseM1):
	def test_it_auth_1_sin_sesion_401_en_los_endpoints_del_m1(self):
		self.como(None)
		for metodo, url in (('get', f'{API}/proyectos/'), ('get', self.url_proyecto()),
							('post', f'{API}/proyectos/'), ('patch', self.url_proyecto()),
							('get', f'{API}/actividades/'), ('get', f'{API}/avances/'),
							('get', f'{API}/evidencias/'), ('get', f'{API}/auditoria/registros/')):
			self.assertEqual(getattr(self.client, metodo)(url, {}, format='json').status_code, 401, url)

	def test_it_auth_2_token_invalido_401(self):
		self.client.credentials(HTTP_AUTHORIZATION='Bearer no.es.un.jwt')
		respuesta = self.client.get(f'{API}/proyectos/')
		self.assertEqual(respuesta.status_code, 401)
