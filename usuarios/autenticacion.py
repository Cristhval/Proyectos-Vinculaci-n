"""Autenticación de la API principal con tokens del proveedor de identidad.

La API principal no conoce contraseñas: comprueba el token (ver ``usuarios/tokens.py``) y
sincroniza la copia local del usuario con los datos que trae.
"""
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed

from .sincronizacion import SincronizadorUsuario
from .tokens import FabricaValidadores


class AuthServiceJWTAuthentication(BaseAuthentication):
	www_authenticate_realm = 'api'

	def authenticate_header(self, request):
		return f'Bearer realm="{self.www_authenticate_realm}"'

	def authenticate(self, request):
		partes = get_authorization_header(request).split()
		if not partes or partes[0].lower() != b'bearer':
			return None
		if len(partes) != 2:
			raise AuthenticationFailed('Encabezado Authorization inválido.')
		claims = FabricaValidadores.obtener().validar(partes[1].decode('latin-1'))
		usuario = SincronizadorUsuario.desde_claims(claims)
		if not usuario.is_active or not usuario.perfil.activo:
			raise AuthenticationFailed('Usuario inactivo.')
		return usuario, claims
