"""Dónde se reciben y guardan las mediciones (patrones Strategy y Factory).

- ``propio``: en esta API y su base de datos (por defecto).
- ``aws``: en el servicio IoT independiente (servicio_iot/: Lambda + DynamoDB). Esta API conserva el
  registro de dispositivos y los permisos, le copia lo mínimo y firma pases de lectura para la web.
"""
import json
import logging
import time
import urllib.error
import urllib.request
from abc import ABC, abstractmethod

import jwt
from django.conf import settings
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.exceptions import APIException

log = logging.getLogger(__name__)

AUDIENCIA_LECTURA = 'iot-lectura'
AUDIENCIA_INTERNA = 'iot-interno'
VIGENCIA_LECTURA = 15 * 60  # segundos
VIGENCIA_INTERNA = 60
ESPERA = 10
LOTE = 500


class ServicioIoTNoDisponible(APIException):
	status_code = status.HTTP_503_SERVICE_UNAVAILABLE
	default_detail = 'El servicio IoT no respondió. No se guardó ningún cambio; inténtelo de nuevo.'


class ServicioMediciones(ABC):
	@abstractmethod
	def publicar(self, dispositivo):
		"""Avisa de un alta, baja, cambio de token o de monitoreo."""

	@abstractmethod
	def actualizar_lecturas(self, dispositivos):
		"""Pone en cada dispositivo (en memoria) su última lectura."""

	@abstractmethod
	def acceso_lectura(self, dispositivo):
		"""Dónde y con qué pase lee la web el historial. ``url`` nula: en esta misma API."""


class ServicioPropio(ServicioMediciones):
	def publicar(self, dispositivo):
		pass

	def actualizar_lecturas(self, dispositivos):
		pass

	def acceso_lectura(self, dispositivo):
		return {'url': None, 'token': None, 'vigencia': None}


class ServicioAWS(ServicioMediciones):
	def _pase(self, audiencia, vigencia, **datos):
		datos.update(aud=audiencia, exp=int(time.time()) + vigencia)
		return jwt.encode(datos, settings.IOT_SERVICIO_CLAVE, algorithm='HS256')

	def _peticion(self, metodo, ruta, datos, autorizacion):
		"""Devuelve ``(código, cuerpo, cabeceras)``, también si el servicio responde con un error."""
		peticion = urllib.request.Request(
			settings.IOT_SERVICIO_URL + ruta, data=json.dumps(datos).encode(), method=metodo,
			headers={'Content-Type': 'application/json', 'Authorization': autorizacion},
		)
		try:
			try:
				respuesta = urllib.request.urlopen(peticion, timeout=ESPERA)
			except urllib.error.HTTPError as error:
				respuesta = error
			with respuesta:
				return respuesta.status, json.loads(respuesta.read()), respuesta.headers
		except (OSError, ValueError) as error:
			log.error('El servicio IoT no respondió a %s %s: %s', metodo, ruta, error)
			raise ServicioIoTNoDisponible() from error

	def _interno(self, metodo, ruta, datos):
		pase = self._pase(AUDIENCIA_INTERNA, VIGENCIA_INTERNA)
		codigo, cuerpo, _ = self._peticion(metodo, ruta, datos, f'Bearer {pase}')
		if codigo != 200:
			log.error('El servicio IoT respondió %s a %s %s: %s', codigo, metodo, ruta, cuerpo.get('message'))
			raise ServicioIoTNoDisponible()
		return cuerpo['data']

	def publicar(self, dispositivo):
		self._interno('PUT', f'/interno/dispositivos/{dispositivo.pk}', {
			'token_hash': dispositivo.token_hash,
			'activo': dispositivo.activo,
			'monitoreo_activo': dispositivo.proyecto.monitoreo_activo,
			'mide_temperatura': dispositivo.mide_temperatura,
			'mide_humedad': dispositivo.mide_humedad,
			'mide_co2': dispositivo.mide_co2,
		})

	def actualizar_lecturas(self, dispositivos):
		if not dispositivos:
			return
		try:
			lecturas = self._interno('POST', '/interno/lecturas', {'ids': [d.pk for d in dispositivos[:LOTE]]})
		except ServicioIoTNoDisponible:
			return  # la lista se muestra igual, con la última lectura conocida
		for dispositivo in dispositivos:
			if lecturas.get(str(dispositivo.pk)):
				dispositivo.ultima_lectura = parse_datetime(lecturas[str(dispositivo.pk)])

	def acceso_lectura(self, dispositivo):
		return {
			'url': f'{settings.IOT_SERVICIO_URL}/api/v1/dispositivos/{dispositivo.pk}/mediciones/',
			'token': self._pase(AUDIENCIA_LECTURA, VIGENCIA_LECTURA, sub=str(dispositivo.pk)),
			'vigencia': VIGENCIA_LECTURA,
		}

	def reenviar(self, datos, autorizacion):
		"""Medición de un equipo que todavía apunta a esta API: se entrega al servicio IoT."""
		return self._peticion('POST', '/api/v1/iot/mediciones/', datos, autorizacion)

	def importar(self, dispositivo):
		"""Copia el historial local. Se puede repetir: no duplica. Devuelve cuántas envió."""
		filas = [
			{**fila, 'fecha_hora': fila['fecha_hora'].isoformat()}
			for fila in dispositivo.mediciones.order_by('fecha_hora').values('temperatura', 'humedad', 'co2', 'fecha_hora')
		]
		for inicio in range(0, len(filas), LOTE):
			self._interno(
				'POST', f'/interno/dispositivos/{dispositivo.pk}/mediciones', {'mediciones': filas[inicio:inicio + LOTE]},
			)
		return len(filas)


class FabricaServicioMediciones:
	_SERVICIOS = {'propio': ServicioPropio, 'aws': ServicioAWS}

	@classmethod
	def obtener(cls):
		return cls._SERVICIOS[settings.IOT_PROVEEDOR]()
