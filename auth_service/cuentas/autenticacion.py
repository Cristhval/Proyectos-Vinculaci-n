"""Autentica las peticiones a este servicio con el token del proveedor de identidad activo."""
from django.conf import settings
from rest_framework import status
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import APIException, AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication

from cuentas.models import Cuenta
from cuentas.servicios import identidad


class ClavesNoDisponibles(APIException):
	status_code = status.HTTP_503_SERVICE_UNAVAILABLE
	default_detail = 'No se pudo comprobar la sesión. Inténtalo de nuevo en unos segundos.'


class AutenticacionFirebase(BaseAuthentication):
	def authenticate_header(self, request):
		return 'Bearer realm="api"'

	def authenticate(self, request):
		partes = get_authorization_header(request).split()
		if len(partes) != 2 or partes[0].lower() != b'bearer':
			return None
		firebase = identidad.cliente_firebase()
		try:
			claims = firebase.verify_id_token(partes[1].decode('latin-1'), clock_skew_seconds=10)
		except firebase.CertificateFetchError as error:
			raise ClavesNoDisponibles() from error
		except (firebase.InvalidIdTokenError, ValueError) as error:
			raise AuthenticationFailed('Token inválido.') from error
		# El rol y el estado se leen de la base, que es la fuente de verdad, y no del token.
		sub = claims['sub']
		cuenta = Cuenta.objects.filter(pk=sub, is_active=True).first() if sub.isdecimal() else None
		if cuenta is None:
			raise AuthenticationFailed('La cuenta no existe o está inactiva.')
		return cuenta, claims


class AutenticacionCuenta(BaseAuthentication):
	_estrategias = {'propio': JWTAuthentication, 'firebase': AutenticacionFirebase}

	def _estrategia(self):
		return self._estrategias[settings.AUTH_PROVEEDOR]()

	def authenticate(self, request):
		return self._estrategia().authenticate(request)

	def authenticate_header(self, request):
		return self._estrategia().authenticate_header(request)
