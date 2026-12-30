"""AuthFacade (patrón Facade): punto único que usan las vistas para todo lo relacionado con el acceso.

Orquesta verificación anti-bots, búsqueda y validación de la cuenta, emisión de tokens y auditoría.
"""
import logging
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone as dt_timezone

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from cuentas.models import (
	CodigoIntercambio, Cuenta, IdentidadSocial, MetodoAcceso, RegistroAcceso, Rol, normalizar_email,
)
from cuentas.servicios.captcha import obtener_verificador
from cuentas.servicios.identidad import obtener_directorio
from cuentas.servicios.tokens import EmisorTokens

MENSAJE_CREDENCIALES = 'Usuario o contraseña incorrectos.'
MENSAJE_SESION = 'Sesión inválida o expirada. Inicia sesión nuevamente.'
logger = logging.getLogger(__name__)


class AuthError(Exception):
	def __init__(self, codigo, mensaje, http_status=400, detalle=None):
		super().__init__(mensaje)
		self.codigo = codigo
		self.mensaje = mensaje
		self.http_status = http_status
		self.detalle = detalle or {}


class AuthFacade:
	@staticmethod
	def _valor_cuenta_ocupado(campo, valor, instancia=None):
		qs = Cuenta.objects.all()
		if instancia:
			qs = qs.exclude(pk=instancia.pk)
		ocupada = Q(email_verificado=True) | Q(is_active=True)
		if campo == 'email':
			return qs.filter(email__iexact=normalizar_email(valor)).filter(ocupada).exists()
		valor = re.sub(r'[\s-]', '', valor or '')
		return qs.filter(documento_identidad=valor).filter(ocupada).exists()

	@classmethod
	def verificar_disponibilidad(cls, campo, valor):
		ocupado = cls._valor_cuenta_ocupado(campo, valor)
		if campo == 'email':
			return {
				'disponible': not ocupado,
				'mensaje': (
					'Este correo ya está registrado. Si es tuyo, inicia sesión o recupera tu contraseña.'
					if ocupado else 'El correo está disponible.'
				),
			}
		return {
			'disponible': not ocupado,
			'mensaje': (
				'Esta cédula ya está registrada. Si es tuya, recupera tu contraseña o contacta al administrador.'
				if ocupado else 'La cédula está disponible.'
			),
		}

	@staticmethod
	def verificar_captcha(captcha_token, ip=None):
		if not obtener_verificador().verificar(captcha_token, ip):
			raise AuthError('captcha_invalido', 'Verificación reCAPTCHA inválida o vencida. Vuelve a marcarla.', 400)

	@staticmethod
	def registrar_acceso(cuenta, identificador, metodo, exito, ip=None):
		RegistroAcceso.objects.create(
			cuenta=cuenta, identificador=(identificador or '')[:150], metodo=metodo, exito=exito, ip=ip,
		)

	@staticmethod
	def buscar_cuenta(identificador):
		valor = (identificador or '').strip()
		if not valor:
			return None
		return Cuenta.objects.filter(Q(username__iexact=valor) | Q(email__iexact=normalizar_email(valor))).first()

	@classmethod
	def login(cls, identificador, password, captcha_token, ip=None):
		obtener_directorio().exigir_sesiones_propias()
		cls.verificar_captcha(captcha_token, ip)
		cuenta = cls.buscar_cuenta(identificador)
		if not cuenta or not cuenta.check_password(password or ''):
			cls.registrar_acceso(cuenta, identificador, MetodoAcceso.PASSWORD, False, ip)
			raise AuthError('credenciales', MENSAJE_CREDENCIALES, 401)
		solicitud = getattr(cuenta, 'solicitud', None)
		if solicitud and solicitud.estado == 'PENDIENTE':
			raise AuthError('solicitud_pendiente', 'Tu solicitud de acceso está en revisión. Te avisaremos por correo.', 403)
		if solicitud and solicitud.estado == 'RECHAZADA':
			raise AuthError('solicitud_rechazada', 'Tu solicitud de acceso no fue aprobada. Contacta al administrador.', 403)
		if not cuenta.is_active or not cuenta.email_verificado:
			cls.registrar_acceso(cuenta, identificador, MetodoAcceso.PASSWORD, False, ip)
			raise AuthError('credenciales', MENSAJE_CREDENCIALES, 401)
		cls.registrar_acceso(cuenta, identificador, MetodoAcceso.PASSWORD, True, ip)
		return EmisorTokens.emitir(cuenta)

	@classmethod
	def validar_datos_cuenta(cls, datos, instancia=None):
		"""Valida unicidad y fortaleza de contraseña. Lanza AuthError('datos_invalidos') con el detalle."""
		from django.contrib.auth.password_validation import validate_password
		from django.core.exceptions import ValidationError

		errores = {}
		qs = Cuenta.objects.exclude(pk=instancia.pk) if instancia else Cuenta.objects.all()
		if 'username' in datos and qs.filter(username__iexact=datos['username']).exists():
			errores['username'] = ['Ese nombre de usuario ya está en uso.']
		if 'email' in datos and cls._valor_cuenta_ocupado('email', datos['email'], instancia):
			errores['email'] = ['Ese correo ya está registrado.']
		if datos.get('documento_identidad') and cls._valor_cuenta_ocupado(
			'documento_identidad', datos['documento_identidad'], instancia,
		):
			errores['documento_identidad'] = ['Ese documento de identidad ya está registrado.']
		if 'password' in datos:
			referencia = instancia or Cuenta(username=datos.get('username', ''), email=datos.get('email', ''))
			try:
				validate_password(datos['password'], referencia)
			except ValidationError as error:
				errores['password'] = list(error.messages)
		if errores:
			raise AuthError('datos_invalidos', 'Revisa los datos ingresados.', 400, errores)
		cls._liberar_solicitudes_abandonadas(datos, instancia)

	@staticmethod
	def _liberar_solicitudes_abandonadas(datos, instancia=None):
		"""Borra las cuentas de solicitudes sin verificar que usan el mismo correo o cédula.

		No cuentan como registradas (ver _valor_cuenta_ocupado), pero siguen ocupando las
		columnas únicas; sin esto, quien escribe una cédula ajena dejaría al dueño con un 500.
		"""
		filtro = Q()
		if datos.get('email'):
			filtro |= Q(email__iexact=normalizar_email(datos['email']))
		if datos.get('documento_identidad'):
			filtro |= Q(documento_identidad=re.sub(r'[\s-]', '', datos['documento_identidad']))
		if not filtro:
			return
		qs = Cuenta.objects.filter(filtro, email_verificado=False, is_active=False, solicitud__isnull=False)
		if instancia:
			qs = qs.exclude(pk=instancia.pk)
		qs.delete()

	@classmethod
	@transaction.atomic
	def registrar_documento(cls, cuenta, valor):
		"""El usuario registra su cédula una sola vez (cuentas creadas con Google/GitHub no la tienen)."""
		from django.core.exceptions import ValidationError
		from cuentas.validadores import ValidadorCedulaEcuatoriana
		if cuenta.documento_identidad:
			raise AuthError('cedula_registrada', 'Tu cédula ya está registrada. Para corregirla, contacta al administrador.', 409)
		cedula = re.sub(r'[\s-]', '', str(valor or ''))
		try:
			ValidadorCedulaEcuatoriana().validar(cedula)
		except ValidationError as error:
			raise AuthError('datos_invalidos', error.messages[0], 400, {'documento_identidad': error.messages}) from error
		cls._liberar_solicitudes_abandonadas({'documento_identidad': cedula}, cuenta)
		if Cuenta.objects.filter(documento_identidad=cedula).exclude(pk=cuenta.pk).exists():
			raise AuthError('datos_invalidos', 'Esa cédula ya está registrada en otra cuenta.', 409, {'documento_identidad': ['Esa cédula ya está registrada en otra cuenta.']})
		cuenta.documento_identidad = cedula
		cuenta.save(update_fields=['documento_identidad'])
		# Tokens nuevos: llevan la cédula y la API principal reemplaza el código PEND- al instante.
		return obtener_directorio().renovar_datos(cuenta)

	@classmethod
	@transaction.atomic
	def crear_cuenta(cls, datos, rol=Rol.ESTUDIANTE, **estado):
		cls.validar_datos_cuenta(datos)
		campos = {k: datos.get(k, '') for k in ('first_name', 'last_name', 'documento_identidad')}
		username = datos.get('username') or cls.username_desde_email(datos['email'])
		cuenta = Cuenta.objects.create_user(username=username, email=datos['email'], rol=rol, **campos, **estado)
		obtener_directorio().fijar_contrasena(cuenta, datos['password'])
		return cuenta

	@classmethod
	@transaction.atomic
	def registrar(cls, datos, captcha_token, ip=None):
		from cuentas.servicios.solicitudes import ServicioSolicitudes
		cuenta, _ = ServicioSolicitudes.crear(datos, captcha_token, ip)
		return cuenta

	@staticmethod
	def username_desde_email(email):
		base = re.sub(r'[^a-z0-9._-]+', '.', normalizar_email(email).split('@')[0]).strip('.')
		base = base or 'usuario'
		username = base[:140]
		if not Cuenta.objects.filter(username__iexact=username).exists():
			return username
		return f'{username[:130]}-{uuid.uuid4().hex[:8]}'

	@staticmethod
	def refrescar(refresh):
		obtener_directorio().exigir_sesiones_propias()
		try:
			token = RefreshToken(refresh)
			cuenta = Cuenta.objects.get(pk=token['sub'])
		except (TokenError, Cuenta.DoesNotExist, KeyError):
			raise AuthError('sesion_invalida', MENSAJE_SESION, 401)
		if not cuenta.is_active:
			token.blacklist()
			raise AuthError('sesion_invalida', MENSAJE_SESION, 401)
		token.blacklist()
		tokens = EmisorTokens.emitir(cuenta)
		return {'access': tokens['access'], 'refresh': tokens['refresh']}

	@staticmethod
	def cerrar_sesion(refresh):
		try:
			RefreshToken(refresh).blacklist()
		except TokenError:
			pass

	@classmethod
	@transaction.atomic
	def editar_cuenta(cls, cuenta, datos):
		cls.validar_datos_cuenta(datos, instancia=cuenta)
		for campo, valor in datos.items():
			setattr(cuenta, campo, valor)
		cuenta.save()
		if datos.get('is_active') is False:
			cls.revocar_sesiones(cuenta)
		return cuenta

	@classmethod
	@transaction.atomic
	def fijar_contrasena(cls, cuenta, password, password2):
		if password != password2:
			raise AuthError('datos_invalidos', 'Las contraseñas no coinciden.', 400, {'password2': ['Las contraseñas no coinciden.']})
		cls.validar_datos_cuenta({'password': password}, instancia=cuenta)
		obtener_directorio().fijar_contrasena(cuenta, password)
		cls.revocar_sesiones(cuenta)

	@staticmethod
	def revocar_sesiones(cuenta):
		obtener_directorio().revocar_sesiones(cuenta)

	@classmethod
	def registrar_sesion(cls, cuenta, claims, ip=None):
		"""Anota en la auditoría un inicio de sesión hecho en Firebase, una vez por inicio."""
		if claims.get('firebase', {}).get('sign_in_provider') != 'password':
			return  # el acceso social ya lo registró resolver_social
		inicio = datetime.fromtimestamp(claims['auth_time'], tz=dt_timezone.utc)
		if not cuenta.accesos.filter(exito=True, fecha__gte=inicio).exists():
			cls.registrar_acceso(cuenta, cuenta.email, MetodoAcceso.PASSWORD, True, ip)

	@classmethod
	def resolver_social(cls, proveedor, identidad, ip=None):
		"""Vincula solo cuentas existentes: por identidad ya vinculada o por correo verificado."""
		vinculo = IdentidadSocial.objects.select_related('cuenta').filter(proveedor=proveedor, uid_externo=identidad.uid).first()
		cuenta = vinculo.cuenta if vinculo else None
		if cuenta is None and identidad.email and identidad.email_verificado:
			cuenta = Cuenta.objects.por_email(identidad.email)
		if cuenta:
			solicitud = getattr(cuenta, 'solicitud', None)
			if solicitud and solicitud.estado == 'PENDIENTE':
				raise AuthError('solicitud_pendiente', 'La solicitud de acceso está en revisión.', 403)
			if solicitud and solicitud.estado == 'RECHAZADA':
				raise AuthError('solicitud_rechazada', 'La solicitud de acceso no fue aprobada.', 403)
			if cuenta.is_active and identidad.email and identidad.email_verificado and not vinculo:
				IdentidadSocial.objects.create(cuenta=cuenta, proveedor=proveedor, uid_externo=identidad.uid)
		if cuenta is None or not cuenta.is_active:
			cls.registrar_acceso(cuenta, identidad.email or identidad.uid, proveedor, False, ip)
			raise AuthError('cuenta_no_registrada', 'La cuenta no está registrada en el sistema.', 403)
		cls.registrar_acceso(cuenta, identidad.email or identidad.uid, proveedor, True, ip)
		return cuenta

	@staticmethod
	def crear_codigo(cuenta):
		codigo = secrets.token_urlsafe(32)
		CodigoIntercambio.objects.create(codigo=codigo, cuenta=cuenta, expira=timezone.now() + timedelta(seconds=60))
		return codigo

	@staticmethod
	def canjear_codigo(codigo):
		with transaction.atomic():
			registro = CodigoIntercambio.objects.select_for_update().select_related('cuenta').filter(codigo=codigo).first()
			if not registro or registro.usado or registro.expira < timezone.now() or not registro.cuenta.is_active:
				raise AuthError('codigo_invalido', 'El código de acceso no es válido o ya expiró. Inicia sesión otra vez.', 400)
			registro.usado = True
			registro.save(update_fields=['usado'])
		return obtener_directorio().abrir_sesion(registro.cuenta)
