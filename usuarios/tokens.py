"""Validación de tokens de acceso (patrones Strategy y Factory).

La API no emite tokens ni conoce contraseñas: solo comprueba los que firmó el proveedor de
identidad. Cada proveedor es una estrategia y ``FabricaValidadores`` elige según ``AUTH_PROVEEDOR``.
"""
import time
from abc import ABC, abstractmethod
from functools import lru_cache

import jwt
from django.conf import settings
from rest_framework import status
from rest_framework.exceptions import APIException, AuthenticationFailed

from .models import RolUsuario

URL_CLAVES_GOOGLE = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
VIGENCIA_CLAVES = 3600  # segundos; Google las rota con días de solape y un kid nuevo fuerza la descarga
TOLERANCIA_RELOJ = 10  # segundos


class ProveedorNoDisponible(APIException):
	"""503 y no 401: con un 401 el frontend cerraría una sesión que sí es válida."""
	status_code = status.HTTP_503_SERVICE_UNAVAILABLE
	default_detail = 'No se pudo comprobar la sesión. Inténtalo de nuevo en unos segundos.'


@lru_cache(maxsize=1)
def claves_google():
	"""Cliente de claves públicas de Google; uno por proceso, para reutilizar su caché."""
	return jwt.PyJWKClient(URL_CLAVES_GOOGLE, lifespan=VIGENCIA_CLAVES, timeout=5)


class ValidadorTokens(ABC):
	@abstractmethod
	def decodificar(self, token):
		"""Devuelve los claims de un token auténtico y vigente, o lanza jwt.InvalidTokenError."""

	def validar(self, token):
		try:
			claims = self.decodificar(token)
		except jwt.ExpiredSignatureError:
			raise AuthenticationFailed('La sesión expiró.', code='token_expired')
		except jwt.PyJWKClientConnectionError as error:
			raise ProveedorNoDisponible() from error
		except jwt.PyJWTError:
			raise AuthenticationFailed('Token inválido.', code='token_not_valid')
		self.comprobar(claims)
		return claims

	def comprobar(self, claims):
		"""Reglas propias del proveedor sobre un token ya auténtico."""


class ValidadorAuthService(ValidadorTokens):
	"""Tokens RS256 firmados por auth-service con su clave privada."""

	def decodificar(self, token):
		config = settings.SIMPLE_JWT
		if not config.get('VERIFYING_KEY'):
			raise AuthenticationFailed('El servidor no tiene configurada la clave pública de auth-service (AUTH_PUBLIC_KEY).')
		return jwt.decode(
			token, config['VERIFYING_KEY'], algorithms=['RS256'],
			audience=config['AUDIENCE'], issuer=config['ISSUER'],
			options={'require': ['exp', 'sub', 'iss', 'aud']},
		)

	def comprobar(self, claims):
		if claims.get('token_type') != 'access':
			raise AuthenticationFailed('Se requiere un token de acceso.', code='token_not_valid')


class ValidadorFirebase(ValidadorTokens):
	"""ID tokens de Firebase Authentication, firmados por Google.

	Solo necesita el id del proyecto, que es público: la API no guarda ningún secreto de Firebase.
	"""
	REQUERIDOS = ['exp', 'iat', 'sub', 'iss', 'aud', 'auth_time']

	def decodificar(self, token):
		proyecto = settings.FIREBASE_PROJECT_ID
		if not proyecto:
			raise AuthenticationFailed('El servidor no tiene configurado el proyecto de Firebase (FIREBASE_PROJECT_ID).')
		comunes = {'audience': proyecto, 'issuer': f'https://securetoken.google.com/{proyecto}', 'leeway': TOLERANCIA_RELOJ}
		if settings.DEBUG and settings.FIREBASE_AUTH_EMULATOR_HOST:
			# El emulador local no firma los tokens. Nunca se llega aquí con DEBUG=False.
			return jwt.decode(token, algorithms=['none'], options={
				'verify_signature': False, 'require': self.REQUERIDOS,
				'verify_exp': True, 'verify_iat': True, 'verify_aud': True, 'verify_iss': True,
			}, **comunes)
		clave = claves_google().get_signing_key_from_jwt(token).key
		return jwt.decode(token, clave, algorithms=['RS256'], options={'require': self.REQUERIDOS}, **comunes)

	def comprobar(self, claims):
		if not claims['sub'] or claims['auth_time'] > time.time() + TOLERANCIA_RELOJ:
			raise AuthenticationFailed('Token inválido.', code='token_not_valid')
		# Cualquiera puede crear una cuenta en un proyecto de Firebase con su clave web, que es
		# pública. El rol solo lo asigna auth-service: sin rol no hay acceso ni perfil.
		if claims.get('rol') not in RolUsuario.values:
			raise AuthenticationFailed('Tu cuenta no tiene un rol asignado en el sistema.', code='sin_rol')


class FabricaValidadores:
	_validadores = {'propio': ValidadorAuthService, 'firebase': ValidadorFirebase}

	@classmethod
	def obtener(cls):
		return cls._validadores[settings.AUTH_PROVEEDOR]()
