"""Quién puede llamar al servicio. Solo biblioteca estándar: la Lambda no lleva dependencias.

- El dispositivo envía su token ``dv_...``; aquí solo se conoce su hash SHA-256.
- La API de proyectos firma con una clave compartida (HMAC-SHA256) pases JWT de corta duración:
  ``iot-lectura`` deja leer un único dispositivo y ``iot-interno`` administra el registro.
  La clave nunca viaja: solo viajan los pases.
"""
import base64
import binascii
import hashlib
import hmac
import json

from errores import NoAutenticado

PREFIJO_TOKEN = 'dv_'
LARGO_MINIMO_CLAVE = 32
TOLERANCIA_RELOJ = 30  # segundos
AUDIENCIA_LECTURA = 'iot-lectura'
AUDIENCIA_INTERNA = 'iot-interno'


def _credencial(cabeceras, esquema):
	partes = (cabeceras.get('authorization') or '').split()
	if len(partes) != 2 or partes[0].lower() != esquema.lower():
		raise NoAutenticado(
			f'Se requiere el encabezado Authorization: {esquema} <token>.',
			cabeceras={'WWW-Authenticate': esquema},
		)
	return partes[1]


def hash_dispositivo(cabeceras):
	"""Hash del token que envió el dispositivo. El token en claro no sale de esta función."""
	token = _credencial(cabeceras, 'Device')
	if not token.startswith(PREFIJO_TOKEN) or len(token) <= len(PREFIJO_TOKEN):
		raise token_invalido()
	return hashlib.sha256(token.encode()).hexdigest()


def token_invalido():
	return NoAutenticado('Token de dispositivo inválido.', cabeceras={'WWW-Authenticate': 'Device'})


def _desde_base64(texto):
	return base64.urlsafe_b64decode(texto + '=' * (-len(texto) % 4))


class VerificadorPases:
	def __init__(self, clave, reloj):
		if len(clave or '') < LARGO_MINIMO_CLAVE:
			raise RuntimeError(f'IOT_SERVICIO_CLAVE debe tener al menos {LARGO_MINIMO_CLAVE} caracteres.')
		self._clave = clave.encode()
		self._reloj = reloj

	def verificar(self, cabeceras, audiencia):
		"""Devuelve los datos de un pase auténtico, vigente y emitido para ``audiencia``."""
		pase = _credencial(cabeceras, 'Bearer')
		invalido = NoAutenticado('Pase inválido o vencido.', cabeceras={'WWW-Authenticate': 'Bearer'})
		try:
			firmado, _, firma = pase.rpartition('.')
			esperada = hmac.new(self._clave, firmado.encode(), hashlib.sha256).digest()
			if not hmac.compare_digest(esperada, _desde_base64(firma)):
				raise invalido
			cabecera, datos = (json.loads(_desde_base64(parte)) for parte in firmado.split('.'))
			vigente = float(datos['exp']) + TOLERANCIA_RELOJ > self._reloj().timestamp()
			if cabecera['alg'] != 'HS256' or datos['aud'] != audiencia or not vigente:
				raise invalido
		except (ValueError, KeyError, TypeError, binascii.Error):
			raise invalido from None
		return datos
