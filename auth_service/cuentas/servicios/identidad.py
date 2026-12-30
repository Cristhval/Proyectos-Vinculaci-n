"""Proveedor de identidad: quién guarda las contraseñas y firma los tokens (Strategy y Factory).

- ``DirectorioPropio``: este mismo servicio (contraseñas en su base y JWT con su clave RSA).
- ``DirectorioFirebase``: Firebase Authentication. Aquí quedan las solicitudes, la cédula, los
  roles y la auditoría; cada cambio de cuenta se copia a Firebase con el mismo número (uid = id).

Las señales de ``Cuenta`` (patrón Observer) avisan de cada alta, cambio o baja, también desde el panel de Django.
Para usar otro proveedor basta con añadir una estrategia.
"""
import json
import logging
from abc import ABC, abstractmethod
from functools import lru_cache

from django.conf import settings
from django.db import transaction

from cuentas.models import Cuenta
from cuentas.servicios.tokens import CLAIMS_CUENTA, EmisorTokens

logger = logging.getLogger(__name__)
LIMITE_CLAIMS = 1000  # bytes que admite Firebase en los claims personalizados
CAMPOS_LOCALES = {'last_login', 'password'}  # cambios que no se copian a Firebase


class DirectorioIdentidad(ABC):
	@abstractmethod
	def publicar(self, cuenta):
		"""Refleja correo, nombre, rol y estado de la cuenta en el proveedor."""

	@abstractmethod
	def eliminar(self, uid):
		"""Borra la cuenta del proveedor."""

	@abstractmethod
	def fijar_contrasena(self, cuenta, password):
		"""Guarda una contraseña ya validada."""

	@abstractmethod
	def revocar_sesiones(self, cuenta):
		"""Impide renovar las sesiones abiertas de la cuenta."""

	@abstractmethod
	def abrir_sesion(self, cuenta):
		"""Datos con los que el frontend abre la sesión de una cuenta ya identificada."""

	@abstractmethod
	def renovar_datos(self, cuenta):
		"""Respuesta tras cambiar datos que viajan en el token."""

	def exigir_sesiones_propias(self):
		"""Lanza AuthError si este servicio no es quien inicia y renueva las sesiones."""


class DirectorioPropio(DirectorioIdentidad):
	def publicar(self, cuenta):
		pass

	def eliminar(self, uid):
		pass

	def fijar_contrasena(self, cuenta, password):
		cuenta.set_password(password)
		cuenta.save(update_fields=['password'])

	def revocar_sesiones(self, cuenta):
		from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
		for token in OutstandingToken.objects.filter(user=cuenta):
			BlacklistedToken.objects.get_or_create(token=token)

	def abrir_sesion(self, cuenta):
		return EmisorTokens.emitir(cuenta)

	def renovar_datos(self, cuenta):
		return EmisorTokens.emitir(cuenta)


@lru_cache(maxsize=1)
def cliente_firebase():
	"""Módulo ``firebase_admin.auth`` con la aplicación ya iniciada (se importa solo si se usa)."""
	import firebase_admin
	from firebase_admin import auth, credentials

	credencial = None
	if settings.FIREBASE_SERVICE_ACCOUNT:
		credencial = credentials.Certificate(json.loads(settings.FIREBASE_SERVICE_ACCOUNT))
	firebase_admin.initialize_app(credencial, {'projectId': settings.FIREBASE_PROJECT_ID, 'httpTimeout': 15})
	return auth


class DirectorioFirebase(DirectorioIdentidad):
	@property
	def firebase(self):
		return cliente_firebase()

	def _llamar(self, operacion, *args, **kwargs):
		"""Ejecuta una operación y traduce los fallos del servicio a un error que entiende el frontend."""
		from firebase_admin.exceptions import FirebaseError
		from cuentas.servicios.fachada import AuthError
		try:
			return operacion(*args, **kwargs)
		except (self.firebase.UserNotFoundError, self.firebase.EmailAlreadyExistsError, self.firebase.UidAlreadyExistsError):
			raise
		except FirebaseError as error:
			logger.exception('Firebase no completó la operación')
			raise AuthError(
				'identidad_no_disponible', 'El servicio de acceso no respondió. No se guardó el cambio; inténtalo de nuevo.', 503,
			) from error

	@staticmethod
	def _claims(cuenta):
		claims = {campo: getattr(cuenta, campo) or '' for campo in CLAIMS_CUENTA if campo != 'email'}
		if len(json.dumps(claims).encode()) > LIMITE_CLAIMS:
			# Los nombres son los únicos campos largos y la API puede vivir sin ellos.
			claims.pop('first_name')
			claims.pop('last_name')
		return claims

	def _guardar(self, uid, datos):
		try:
			self._llamar(self.firebase.update_user, uid, **datos)
		except self.firebase.UserNotFoundError:
			self._llamar(self.firebase.create_user, uid=uid, **datos)

	def _liberar_correo(self, uid, email):
		"""Quita de Firebase un usuario que ocupa el correo y no pertenece a ninguna cuenta del sistema."""
		from cuentas.servicios.fachada import AuthError
		ocupante = self._llamar(self.firebase.get_user_by_email, email)
		if ocupante.uid.isdecimal() and Cuenta.objects.filter(pk=ocupante.uid).exists():
			raise AuthError('datos_invalidos', 'Ese correo ya está en uso.', 409, {'email': ['Ese correo ya está en uso.']})
		self._llamar(self.firebase.delete_user, ocupante.uid)

	def publicar(self, cuenta):
		uid = str(cuenta.pk)
		datos = {
			'email': cuenta.email, 'email_verified': cuenta.email_verificado, 'disabled': not cuenta.is_active,
			'display_name': cuenta.get_full_name() or cuenta.username,
		}
		try:
			self._guardar(uid, datos)
		except self.firebase.EmailAlreadyExistsError:
			self._liberar_correo(uid, cuenta.email)
			self._guardar(uid, datos)
		self._llamar(self.firebase.update_user, uid, custom_claims=self._claims(cuenta))

	def eliminar(self, uid):
		try:
			self._llamar(self.firebase.delete_user, uid)
		except self.firebase.UserNotFoundError:
			pass

	def fijar_contrasena(self, cuenta, password):
		self._llamar(self.firebase.update_user, str(cuenta.pk), password=password)
		# También invalida el enlace de recuperación usado: su firma incluye este campo.
		cuenta.set_unusable_password()
		cuenta.save(update_fields=['password'])

	def tiene_contrasena(self, cuenta):
		usuario = self._llamar(self.firebase.get_user, str(cuenta.pk))
		return any(p.provider_id == 'password' for p in usuario.provider_data)

	def revocar_sesiones(self, cuenta):
		self._llamar(self.firebase.revoke_refresh_tokens, str(cuenta.pk))

	def abrir_sesion(self, cuenta):
		pase = self._llamar(self.firebase.create_custom_token, str(cuenta.pk))
		return {'firebase_token': pase.decode(), 'user': EmisorTokens.datos_usuario(cuenta)}

	def renovar_datos(self, cuenta):
		return {'user': EmisorTokens.datos_usuario(cuenta)}

	def exigir_sesiones_propias(self):
		from cuentas.servicios.fachada import AuthError
		raise AuthError('sesion_en_firebase', 'El inicio de sesión se hace con Firebase. Actualiza la página.', 410)


_DIRECTORIOS = {'propio': DirectorioPropio, 'firebase': DirectorioFirebase}


def obtener_directorio():
	return _DIRECTORIOS[settings.AUTH_PROVEEDOR]()


def al_guardar_cuenta(sender, instance, raw=False, update_fields=None, **kwargs):
	if raw or (update_fields and set(update_fields) <= CAMPOS_LOCALES):
		return
	obtener_directorio().publicar(instance)


def al_borrar_cuenta(sender, instance, **kwargs):
	uid = str(instance.pk)

	def eliminar():
		try:
			obtener_directorio().eliminar(uid)
		except Exception:
			# La cuenta ya no existe aquí: su token no sirve en este servicio. Queda en el log.
			logger.exception('No se pudo borrar la cuenta %s del proveedor de identidad', uid)

	transaction.on_commit(eliminar)
