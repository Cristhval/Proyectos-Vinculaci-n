"""Con AUTH_PROVEEDOR=firebase, auth-service administra las cuentas en Firebase y no guarda contraseñas."""
import os
import time
from io import StringIO
from unittest.mock import patch

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from cuentas.models import Cuenta, EstadoSolicitud, RegistroAcceso, SolicitudAcceso
from cuentas.servicios.fachada import AuthError, AuthFacade
from cuentas.servicios.recuperacion import ServicioRecuperacion
from cuentas.servicios.solicitudes import ServicioSolicitudes
from cuentas.tests.firebase_falso import FirebaseFalso
from cuentas.tests.utils import crear_cuenta

REGISTRO = {
	'email': 'ana.paz@unl.edu.ec', 'password': 'Clave.Segura1', 'first_name': 'Ana', 'last_name': 'Paz',
	'documento_identidad': '1104680135', 'rol_solicitado': 'DOCENTE', 'motivo': 'Dirijo un proyecto de vinculación.',
}


@override_settings(AUTH_PROVEEDOR='firebase')
class CasoFirebase(TestCase):
	def setUp(self):
		cache.clear()
		self.firebase = FirebaseFalso()
		parche = patch('cuentas.servicios.identidad.cliente_firebase', return_value=self.firebase)
		parche.start()
		self.addCleanup(parche.stop)
		self.client = APIClient()

	def usuario(self, cuenta):
		return self.firebase.usuarios[str(cuenta.pk)]

	def entrar(self, cuenta, proveedor='password', auth_time=None):
		self.firebase.tokens['token'] = {
			'sub': str(cuenta.pk), 'uid': str(cuenta.pk), 'auth_time': auth_time or int(time.time()),
			'firebase': {'sign_in_provider': proveedor},
		}
		self.client.credentials(HTTP_AUTHORIZATION='Bearer token')


class DirectorioTest(CasoFirebase):
	def test_cada_cuenta_conserva_su_numero_y_lleva_su_rol(self):
		cuenta = crear_cuenta('ana', rol='DOCENTE', first_name='Ana', last_name='Paz')
		usuario = self.usuario(cuenta)
		self.assertEqual(usuario.email, 'ana@unl.edu.ec')
		self.assertFalse(usuario.disabled)
		self.assertEqual(usuario.custom_claims, {
			'rol': 'DOCENTE', 'username': 'ana', 'first_name': 'Ana', 'last_name': 'Paz', 'documento_identidad': '',
		})

	def test_los_claims_no_pasan_del_limite_de_firebase(self):
		cuenta = crear_cuenta('ana', rol='DOCENTE', first_name='ñ' * 150, last_name='ñ' * 150)
		claims = self.usuario(cuenta).custom_claims
		self.assertEqual(claims['rol'], 'DOCENTE')
		self.assertNotIn('first_name', claims)

	def test_cambiar_rol_y_desactivar_se_refleja_y_cierra_sesiones(self):
		cuenta = crear_cuenta('ana', rol='DOCENTE')
		AuthFacade.editar_cuenta(cuenta, {'rol': 'COORDINADOR', 'is_active': False})
		self.assertEqual(self.usuario(cuenta).custom_claims['rol'], 'COORDINADOR')
		self.assertTrue(self.usuario(cuenta).disabled)
		self.assertEqual(self.firebase.revocados, [str(cuenta.pk)])

	def test_si_firebase_falla_el_cambio_no_se_guarda(self):
		cuenta = crear_cuenta('ana', rol='DOCENTE')
		self.firebase.caido = True
		with self.assertRaises(AuthError) as contexto:
			AuthFacade.editar_cuenta(cuenta, {'rol': 'ADMIN'})
		self.assertEqual(contexto.exception.http_status, 503)
		cuenta.refresh_from_db()
		self.assertEqual(cuenta.rol, 'DOCENTE')

	def test_borrar_la_cuenta_la_borra_en_firebase(self):
		cuenta = crear_cuenta('ana')
		with self.captureOnCommitCallbacks(execute=True):
			cuenta.delete()
		self.assertEqual(self.firebase.usuarios, {})

	def test_un_correo_ocupado_por_alguien_ajeno_al_sistema_se_recupera(self):
		self.firebase.create_user(uid='intruso', email='ana@unl.edu.ec')
		cuenta = crear_cuenta('ana')
		self.assertEqual(list(self.firebase.usuarios), [str(cuenta.pk)])

	def test_entrar_al_panel_de_django_no_llama_a_firebase(self):
		cuenta = crear_cuenta('ana')
		self.firebase.caido = True
		cuenta.save(update_fields=['last_login'])


class ContrasenasTest(CasoFirebase):
	def test_crear_cuenta_guarda_la_contrasena_solo_en_firebase(self):
		cuenta = AuthFacade.crear_cuenta(REGISTRO, rol='DOCENTE')
		self.assertEqual(self.usuario(cuenta).password, 'Clave.Segura1')
		cuenta.refresh_from_db()
		self.assertFalse(cuenta.has_usable_password())

	def test_restablecer_cambia_la_de_firebase_y_el_enlace_sirve_una_vez(self):
		from django.contrib.auth.tokens import default_token_generator
		from django.utils.encoding import force_bytes
		from django.utils.http import urlsafe_base64_encode
		cuenta = crear_cuenta('ana')
		uid, token = urlsafe_base64_encode(force_bytes(cuenta.pk)), default_token_generator.make_token(cuenta)
		ServicioRecuperacion.restablecer(uid, token, 'Otra.Clave9', 'Otra.Clave9')
		self.assertEqual(self.usuario(cuenta).password, 'Otra.Clave9')
		self.assertIn(str(cuenta.pk), self.firebase.revocados)
		with self.assertRaises(AuthError):
			ServicioRecuperacion.restablecer(uid, token, 'Tercera.Clave9', 'Tercera.Clave9')


class SolicitudesTest(CasoFirebase):
	def test_la_cuenta_nace_deshabilitada_y_se_habilita_al_aprobar(self):
		cuenta, solicitud = ServicioSolicitudes.crear(REGISTRO, '')
		self.assertTrue(self.usuario(cuenta).disabled)
		self.assertFalse(self.usuario(cuenta).email_verified)
		Cuenta.objects.filter(pk=cuenta.pk).update(email_verificado=True)
		solicitud = SolicitudAcceso.objects.get(pk=solicitud.pk)
		ServicioSolicitudes.aprobar(solicitud, None, 'DOCENTE')
		self.assertFalse(self.usuario(cuenta).disabled)
		self.assertTrue(self.usuario(cuenta).email_verified)
		self.assertEqual(self.usuario(cuenta).custom_claims['rol'], 'DOCENTE')

	def test_repetir_una_solicitud_sin_verificar_no_deja_usuarios_sueltos(self):
		with self.captureOnCommitCallbacks(execute=True):
			ServicioSolicitudes.crear(REGISTRO, '')
			cuenta, _ = ServicioSolicitudes.crear(REGISTRO, '')
		self.assertEqual(list(self.firebase.usuarios), [str(cuenta.pk)])
		self.assertEqual(SolicitudAcceso.objects.get().estado, EstadoSolicitud.PENDIENTE)


class SesionTest(CasoFirebase):
	def test_la_api_de_cuentas_acepta_el_token_y_usa_el_rol_de_la_base(self):
		self.entrar(crear_cuenta('jefa', rol='ADMIN'))
		self.assertEqual(self.client.get('/api/auth/cuentas/').status_code, 200)
		self.entrar(crear_cuenta('ana', rol='DOCENTE'))
		self.assertEqual(self.client.get('/api/auth/cuentas/').status_code, 403)

	def test_rechaza_token_invalido_usuario_ajeno_y_cuenta_inactiva(self):
		self.client.credentials(HTTP_AUTHORIZATION='Bearer otro')
		self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)
		inactiva = crear_cuenta('ana', is_active=False)
		self.entrar(inactiva)
		self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)
		self.firebase.tokens['token']['sub'] = 'Xy12AjenoAlSistema'
		self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

	def test_ya_no_inicia_ni_renueva_sesiones(self):
		crear_cuenta('ana')
		login = self.client.post('/api/auth/login/', {'usuario': 'ana', 'password': 'Clave.Segura1'}, format='json')
		self.assertEqual(login.status_code, 410)
		self.assertEqual(self.client.post('/api/auth/refresh/', {'refresh': 'x'}, format='json').status_code, 410)

	def test_registra_cada_inicio_de_sesion_una_sola_vez(self):
		cuenta = crear_cuenta('ana')
		self.entrar(cuenta)
		for _ in range(2):
			self.assertEqual(self.client.post('/api/auth/sesion/').status_code, 200)
		acceso = RegistroAcceso.objects.get()
		self.assertEqual((acceso.cuenta, acceso.metodo, acceso.exito), (cuenta, 'password', True))

	def test_el_acceso_social_no_se_registra_dos_veces(self):
		self.entrar(crear_cuenta('ana'), proveedor='custom')
		self.client.post('/api/auth/sesion/')
		self.assertFalse(RegistroAcceso.objects.exists())

	def test_el_acceso_social_entrega_un_pase_de_firebase(self):
		cuenta = crear_cuenta('ana')
		codigo = AuthFacade.crear_codigo(cuenta)
		datos = self.client.post('/api/auth/social/canjear/', {'code': codigo}, format='json').json()['data']
		self.assertEqual(datos['firebase_token'], f'pase-{cuenta.pk}')
		self.assertNotIn('access', datos)

	def test_registrar_la_cedula_actualiza_los_claims(self):
		cuenta = crear_cuenta('ana')
		self.entrar(cuenta)
		r = self.client.post('/api/auth/me/documento/', {'documento_identidad': '1104680135'}, format='json')
		self.assertEqual(r.status_code, 200, r.content)
		self.assertNotIn('access', r.json()['data'])
		self.assertEqual(self.usuario(cuenta).custom_claims['documento_identidad'], '1104680135')


class ExportarTest(CasoFirebase):
	def exportar(self, *args):
		salida = StringIO()
		call_command('exportar_firebase', *args, stdout=salida)
		return salida.getvalue()

	def cuentas_anteriores(self):
		with override_settings(AUTH_PROVEEDOR='propio'):
			return crear_cuenta('admin', rol='ADMIN'), crear_cuenta('ana', rol='DOCENTE', is_active=False)

	def test_copia_las_cuentas_con_su_numero_rol_y_estado(self):
		admin, ana = self.cuentas_anteriores()
		self.exportar()
		self.exportar()  # se puede repetir
		self.assertEqual(self.usuario(admin).custom_claims['rol'], 'ADMIN')
		self.assertTrue(self.usuario(ana).disabled)
		admin.refresh_from_db()
		self.assertTrue(admin.check_password('Clave.Segura1'), 'el hash anterior se conserva para poder volver atrás')

	def test_simular_no_escribe_nada(self):
		self.cuentas_anteriores()
		self.assertIn('2', self.exportar('--simular'))
		self.assertEqual(self.firebase.usuarios, {})

	def test_las_cuentas_de_demostracion_reciben_su_clave_si_aun_no_tienen(self):
		admin, _ = self.cuentas_anteriores()
		with patch.dict(os.environ, {'SEED_ADMIN_PASSWORD': 'Semilla.Clave7'}):
			self.exportar()
			self.assertEqual(self.usuario(admin).password, 'Semilla.Clave7')
			self.firebase.update_user(str(admin.pk), password='Cambiada.Clave8')
			self.exportar()
		self.assertEqual(self.usuario(admin).password, 'Cambiada.Clave8')

	def test_con_el_proveedor_propio_no_hace_nada(self):
		with override_settings(AUTH_PROVEEDOR='propio'):
			crear_cuenta('ana')
			self.exportar()
		self.assertEqual(self.firebase.usuarios, {})
