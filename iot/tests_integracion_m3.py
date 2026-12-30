"""M3 · Pruebas de integración frontend-backend del monitoreo (HU-29 y HU-30).

Cada prueba recorre la API como lo hace la vista de monitoreo del frontend
(``GET /api/v1/dispositivos/{id}/mediciones/`` y ``GET /api/v1/proyectos/{id}/dispositivos/``
con JWT Bearer) y verifica el criterio de aceptación indicado en su nombre:
``test_it_<HU>_<n>_...``.

Las pruebas marcadas con ``@expectedFailure`` describen lo que pide la HU y hoy FALLAN
por un bug documentado en ``docs/pruebas/m3-informe-pruebas.md`` (BUG-xx). No se cambió
la lógica de negocio: al corregir el bug, la prueba saldrá como "unexpected success" y
bastará con quitar el decorador.

HU-31 (umbrales), HU-32 (alertas) y HU-33 (centro de alertas) no tienen pruebas aquí:
su backend todavía no existe (ver el informe).
"""
from datetime import timedelta
from unittest import expectedFailure

from django.utils import timezone
from django.utils.dateparse import parse_datetime

from iot.models import DispositivoIoT, Medicion
from proyectos.m1_fixtures import API, BaseM1
from proyectos.models import EstadoProyecto


class BaseM3(BaseM1):
	"""Proyecto en ejecución con monitoreo activo y un ESP32 registrado."""

	def setUp(self):
		super().setUp()
		self.proyecto.estado = EstadoProyecto.EN_EJECUCION
		self.proyecto.monitoreo_activo = True
		self.proyecto.save(update_fields=['estado', 'monitoreo_activo'])
		self.dispositivo = self.crear_dispositivo('esp32-maceta-01', 'Maceta piloto')
		self.ahora = timezone.now().replace(microsecond=0)

	def crear_dispositivo(self, identificador, nombre, **campos):
		return DispositivoIoT.objects.create(
			proyecto=self.proyecto, identificador=identificador, nombre=nombre,
			token_hash=identificador.ljust(64, '0')[:64], **campos,
		)

	def medir(self, dispositivo=None, minutos_atras=0, **valores):
		"""Medición guardada como la deja el endpoint del ESP32 (actualiza la última lectura)."""
		dispositivo = dispositivo or self.dispositivo
		datos = {'temperatura': 23.8, 'humedad': 63.0, 'co2': 420.0, **valores}
		fecha = self.ahora - timedelta(minutes=minutos_atras)
		medicion = Medicion.objects.create(dispositivo=dispositivo, fecha_hora=fecha, **datos)
		if dispositivo.ultima_lectura is None or fecha > dispositivo.ultima_lectura:
			dispositivo.ultima_lectura = fecha
			dispositivo.save(update_fields=['ultima_lectura'])
		return medicion

	def serie(self, cantidad, cada_minutos=1, dispositivo=None):
		"""``cantidad`` mediciones, una cada ``cada_minutos``, terminando ahora."""
		dispositivo = dispositivo or self.dispositivo
		Medicion.objects.bulk_create([
			Medicion(
				dispositivo=dispositivo, temperatura=20 + i % 5, humedad=60 + i % 10, co2=420,
				fecha_hora=self.ahora - timedelta(minutes=i * cada_minutos),
			)
			for i in range(cantidad)
		])

	def url_mediciones(self, dispositivo=None):
		return f'{API}/dispositivos/{(dispositivo or self.dispositivo).pk}/mediciones/'

	def mediciones(self, perfil=None, dispositivo=None, **params):
		respuesta = self.como(perfil or self.docente).get(self.url_mediciones(dispositivo), params)
		self.assertEqual(respuesta.status_code, 200, respuesta.data)
		return respuesta.data


# --- HU-29: mediciones en tiempo real ------------------------------------------

class HU29TiempoRealTests(BaseM3):
	def test_it_29_1_la_ultima_medicion_trae_cada_variable_y_su_hora(self):
		self.medir(minutos_atras=10, temperatura=21.0)
		self.medir(minutos_atras=1, temperatura=23.9, humedad=63.0, co2=420.0)

		# La tarjeta "Tiempo real" pide la última lectura con page_size=1.
		datos = self.mediciones(page=1, page_size=1)
		self.assertEqual(datos['count'], 2)
		ultima = datos['results'][0]
		self.assertEqual(ultima['temperatura'], 23.9)
		self.assertEqual(ultima['humedad'], 63.0)
		self.assertEqual(ultima['co2'], 420.0)
		self.assertEqual(parse_datetime(ultima['fecha_hora']), self.ahora - timedelta(minutes=1))

	def test_it_29_1_variable_que_el_equipo_no_mide_llega_vacia(self):
		sin_co2 = self.crear_dispositivo('esp32-sin-co2', 'Sin CO2', mide_co2=False)
		self.medir(dispositivo=sin_co2, co2=None)
		ultima = self.mediciones(dispositivo=sin_co2, page_size=1)['results'][0]
		self.assertIsNone(ultima['co2'])
		self.assertIsNotNone(ultima['temperatura'])

	def test_it_29_1_la_lectura_nueva_aparece_en_la_siguiente_consulta(self):
		"""El sondeo del frontend vuelve a pedir page_size=1: sin recargar, ve el valor nuevo."""
		self.medir(minutos_atras=2, temperatura=23.0)
		self.assertEqual(self.mediciones(page_size=1)['results'][0]['temperatura'], 23.0)
		self.medir(minutos_atras=0, temperatura=24.9, humedad=90.0)
		ultima = self.mediciones(page_size=1)['results'][0]
		self.assertEqual((ultima['temperatura'], ultima['humedad']), (24.9, 90.0))

	def test_it_29_4_varios_dispositivos_cada_uno_con_su_estado_y_ultima_lectura(self):
		segundo = self.crear_dispositivo('esp32-maceta-02', 'Maceta 2')
		self.medir(minutos_atras=1)
		respuesta = self.como(self.estudiante).get(f'{API}/proyectos/{self.proyecto.pk}/dispositivos/')
		self.assertEqual(respuesta.status_code, 200)
		por_id = {d['id']: d for d in respuesta.data['data']}
		self.assertEqual(set(por_id), {self.dispositivo.pk, segundo.pk})
		self.assertEqual(por_id[self.dispositivo.pk]['estado_conexion'], 'EN_LINEA')
		self.assertIsNotNone(por_id[self.dispositivo.pk]['ultima_lectura'])
		self.assertEqual(por_id[segundo.pk]['estado_conexion'], 'PENDIENTE')
		self.assertIsNone(por_id[segundo.pk]['ultima_lectura'])


# --- HU-30: historial de mediciones --------------------------------------------

class HU30HistorialTests(BaseM3):
	def test_it_30_1_filtra_por_rango_de_fecha_y_hora_con_ambos_extremos(self):
		self.serie(60)  # una por minuto durante la última hora
		desde = (self.ahora - timedelta(minutes=30)).isoformat()
		hasta = (self.ahora - timedelta(minutes=21)).isoformat()
		datos = self.mediciones(desde=desde, hasta=hasta, page_size=100)
		self.assertEqual(datos['count'], 10)
		for m in datos['results']:
			fecha = parse_datetime(m['fecha_hora'])
			self.assertGreaterEqual(fecha, parse_datetime(desde))
			self.assertLessEqual(fecha, parse_datetime(hasta))

	def test_it_30_1_desde_con_fecha_sin_hora_empieza_a_las_cero_horas(self):
		hoy = timezone.localtime(self.ahora).date()
		self.medir()
		self.assertEqual(self.mediciones(desde=hoy.isoformat())['count'], 1)
		manana = (hoy + timedelta(days=1)).isoformat()
		self.assertEqual(self.mediciones(desde=manana)['count'], 0)

	@expectedFailure  # BUG-26: "hasta" con fecha sin hora se toma como las 00:00 y deja fuera ese día.
	def test_it_30_1_hasta_con_fecha_sin_hora_incluye_el_dia_completo(self):
		hoy = timezone.localtime(self.ahora).date()
		self.medir()
		# El rango "Personalizado" del frontend envía AAAA-MM-DD en desde y hasta.
		self.assertEqual(self.mediciones(desde=hoy.isoformat(), hasta=hoy.isoformat())['count'], 1)

	def test_it_30_1_cada_dispositivo_tiene_su_propio_historial(self):
		otro = self.crear_dispositivo('esp32-huerto-02', 'Huerto 2')
		self.serie(5)
		self.serie(3, dispositivo=otro)
		self.assertEqual(self.mediciones()['count'], 5)
		datos = self.mediciones(dispositivo=otro)
		self.assertEqual(datos['count'], 3)
		self.assertEqual({m['dispositivo'] for m in datos['results']}, {otro.pk})

	def test_it_30_2_tabla_paginada_de_la_mas_reciente_a_la_mas_antigua(self):
		self.serie(25)
		pagina1 = self.mediciones()
		self.assertEqual(pagina1['count'], 25)
		self.assertEqual(len(pagina1['results']), 10)
		self.assertIsNotNone(pagina1['next'])
		self.assertIsNone(pagina1['previous'])
		pagina3 = self.mediciones(page=3)
		self.assertEqual(len(pagina3['results']), 5)
		self.assertIsNone(pagina3['next'])
		fechas = [parse_datetime(m['fecha_hora']) for m in pagina1['results'] + self.mediciones(page=2)['results'] + pagina3['results']]
		self.assertEqual(fechas, sorted(fechas, reverse=True))
		self.assertEqual(len(set(fechas)), 25)

	def test_it_30_2_mediciones_con_la_misma_hora_salen_de_la_ultima_guardada_a_la_primera(self):
		primera = self.medir(temperatura=20.0)
		segunda = self.medir(temperatura=21.0)
		ids = [m['id'] for m in self.mediciones()['results']]
		self.assertEqual(ids, [segunda.pk, primera.pk])

	def test_it_30_4_rango_sin_datos_devuelve_lista_vacia_sin_error(self):
		self.medir()
		desde = (self.ahora - timedelta(days=10)).isoformat()
		hasta = (self.ahora - timedelta(days=9)).isoformat()
		datos = self.mediciones(desde=desde, hasta=hasta)
		self.assertEqual((datos['count'], datos['results']), (0, []))

	def test_it_30_fecha_invalida_400_con_mensaje(self):
		respuesta = self.como(self.docente).get(self.url_mediciones(), {'desde': '29/12/2026'})
		self.assertEqual(respuesta.status_code, 400)
		self.assertIn('Fecha inválida', respuesta.data['message'])

	@expectedFailure  # BUG-25: page_size se limita a 100 y el frontend pide 500 para el resumen de 24 h.
	def test_it_30_5_el_resumen_de_24_h_recibe_todas_las_mediciones_que_pide(self):
		# 24 h con una medición cada 5 min (intervalo aprobado) = 288 mediciones.
		self.serie(288, cada_minutos=5)
		desde = (self.ahora - timedelta(days=1)).isoformat()
		datos = self.mediciones(desde=desde, page=1, page_size=500)
		self.assertEqual(datos['count'], 288)
		self.assertEqual(len(datos['results']), 288)

	def test_it_30_6_la_exportacion_recorre_todas_las_paginas_con_next(self):
		"""El CSV se arma siguiendo ``next`` hasta el final; ninguna medición se pierde."""
		self.serie(230)
		url, vistas = self.url_mediciones(), []
		self.como(self.docente)
		params = {'page': 1, 'page_size': 500}
		while url:
			datos = self.client.get(url, params).data
			vistas.extend(m['id'] for m in datos['results'])
			url, params = datos['next'], None
		self.assertEqual(len(vistas), 230)
		self.assertEqual(len(set(vistas)), 230)

	def test_it_30_el_historial_se_conserva_al_dar_de_baja_el_dispositivo(self):
		self.serie(4)
		self.dispositivo.activo = False
		self.dispositivo.fecha_baja = self.ahora
		self.dispositivo.save(update_fields=['activo', 'fecha_baja'])
		self.assertEqual(self.mediciones()['count'], 4)

	def test_it_30_quien_ve_el_proyecto_consulta_el_historial_y_el_resto_no(self):
		self.medir()
		# HU-30: docente, estudiante del proyecto y coordinador (más administrador y directivo).
		for perfil in (self.docente, self.estudiante, self.coordinador, self.admin, self.directivo):
			respuesta = self.como(perfil).get(self.url_mediciones())
			self.assertEqual(respuesta.status_code, 200, perfil.rol)
		for perfil in (self.estudiante_ajeno, self.otro_docente):
			respuesta = self.como(perfil).get(self.url_mediciones())
			self.assertEqual(respuesta.status_code, 403, perfil.codigo)
		self.assertEqual(self.como(None).get(self.url_mediciones()).status_code, 401)
