"""La API acepta los ID tokens de Firebase Authentication cuando AUTH_PROVEEDOR=firebase."""
import time
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from usuarios.models import Usuario
from usuarios.tests_utils import CLAVE_PRIVADA_TEST, CLAVE_PUBLICA_TEST, SIMPLE_JWT_TEST, token_para

PROYECTO = 'vinculacion-pruebas'
FIREBASE = {'AUTH_PROVEEDOR': 'firebase', 'FIREBASE_PROJECT_ID': PROYECTO, 'FIREBASE_AUTH_EMULATOR_HOST': ''}


def token_firebase(sub='7', clave=CLAVE_PRIVADA_TEST, algoritmo='RS256', quitar=(), **extra):
	"""Firma un token con la misma forma que los ID tokens de Firebase."""
	ahora = int(time.time())
	claims = {
		'iss': f'https://securetoken.google.com/{PROYECTO}', 'aud': PROYECTO, 'sub': sub, 'user_id': sub,
		'auth_time': ahora - 10, 'iat': ahora - 10, 'exp': ahora + 3600,
		'email': f'u{sub}@unl.edu.ec', 'email_verified': True, 'firebase': {'sign_in_provider': 'password'},
		'rol': 'DOCENTE', 'username': f'u{sub}', 'first_name': 'Ana', 'last_name': 'Paz', 'documento_identidad': '',
	}
	claims.update(extra)
	for campo in quitar:
		claims.pop(campo)
	return jwt.encode(claims, clave, algorithm=algoritmo, headers={'kid': 'prueba'})


class ClavesFijas:
	"""Sustituye la descarga de claves públicas de Google."""
	def get_signing_key_from_jwt(self, token):
		return SimpleNamespace(key=CLAVE_PUBLICA_TEST)


class ClavesSinRed:
	def get_signing_key_from_jwt(self, token):
		raise jwt.PyJWKClientConnectionError('sin red')


@override_settings(SIMPLE_JWT=SIMPLE_JWT_TEST, **FIREBASE)
class TokenFirebaseTest(TestCase):
	def setUp(self):
		self.client = APIClient()
		parche = patch('usuarios.tokens.claves_google', return_value=ClavesFijas())
		parche.start()
		self.addCleanup(parche.stop)

	def me(self, token):
		self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
		return self.client.get('/api/v1/usuarios/me/')

	def test_token_valido_entra_con_su_rol(self):
		for indice, rol in enumerate(('ADMIN', 'COORDINADOR', 'DOCENTE', 'ESTUDIANTE', 'DIRECTIVO'), start=1):
			with self.subTest(rol=rol):
				r = self.me(token_firebase(str(indice), rol=rol))
				self.assertEqual(r.status_code, 200, r.content)
				self.assertEqual(r.data['data']['rol'], rol)

	def test_conserva_el_perfil_que_ya_tenia_la_cuenta(self):
		with override_settings(AUTH_PROVEEDOR='propio'):
			self.me(token_para({'sub': '7', 'username': 'u7', 'email': 'u7@unl.edu.ec', 'rol': 'DOCENTE'}))
		anterior = Usuario.objects.get(auth_uid='7')
		self.assertEqual(self.me(token_firebase('7')).status_code, 200)
		self.assertEqual(Usuario.objects.get().pk, anterior.pk)

	def test_cuenta_sin_rol_no_entra_ni_crea_perfil(self):
		self.assertEqual(self.me(token_firebase(quitar=['rol'])).status_code, 401)
		self.assertEqual(self.me(token_firebase(rol='')).status_code, 401)
		self.assertEqual(self.me(token_firebase(rol='SUPERJEFE')).status_code, 401)
		self.assertFalse(Usuario.objects.exists())

	def test_token_de_otro_proyecto_firma_ajena_o_vencido_401(self):
		from cryptography.hazmat.primitives.asymmetric import rsa
		ajena = rsa.generate_private_key(public_exponent=65537, key_size=2048)
		ahora = int(time.time())
		casos = {
			'audiencia': token_firebase(aud='otro-proyecto'),
			'emisor': token_firebase(iss='https://securetoken.google.com/otro-proyecto'),
			'firma': token_firebase(clave=ajena),
			'vencido': token_firebase(exp=ahora - 60),
			'sin sujeto': token_firebase(sub=''),
			'inicio de sesión futuro': token_firebase(auth_time=ahora + 3600),
			'sin firma': token_firebase(clave=None, algoritmo='none'),
			'basura': 'no.es.un.jwt',
		}
		for nombre, token in casos.items():
			with self.subTest(nombre):
				self.assertEqual(self.me(token).status_code, 401)

	def test_ya_no_acepta_tokens_del_servicio_propio(self):
		self.assertEqual(self.me(token_para({'sub': '7', 'username': 'u7', 'rol': 'ADMIN'})).status_code, 401)

	def test_si_google_no_responde_es_503_y_no_cierra_la_sesion(self):
		with patch('usuarios.tokens.claves_google', return_value=ClavesSinRed()):
			self.assertEqual(self.me(token_firebase()).status_code, 503)

	@override_settings(FIREBASE_PROJECT_ID='')
	def test_sin_proyecto_configurado_rechaza_todo(self):
		self.assertEqual(self.me(token_firebase()).status_code, 401)

	@override_settings(DEBUG=False, FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099')
	def test_fuera_de_desarrollo_no_acepta_tokens_sin_firma_del_emulador(self):
		self.assertEqual(self.me(token_firebase(clave=None, algoritmo='none')).status_code, 401)

	@override_settings(DEBUG=True, FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099')
	def test_en_desarrollo_acepta_el_emulador_pero_exige_proyecto_y_rol(self):
		self.assertEqual(self.me(token_firebase(clave=None, algoritmo='none')).status_code, 200)
		self.assertEqual(self.me(token_firebase(clave=None, algoritmo='none', aud='otro')).status_code, 401)
		self.assertEqual(self.me(token_firebase(clave=None, algoritmo='none', quitar=['rol'])).status_code, 401)


@override_settings(SIMPLE_JWT=SIMPLE_JWT_TEST, AUTH_PROVEEDOR='propio', FIREBASE_PROJECT_ID=PROYECTO)
class ProveedorPropioTest(TestCase):
	def test_con_el_proveedor_propio_no_se_aceptan_tokens_de_firebase(self):
		client = APIClient()
		client.credentials(HTTP_AUTHORIZATION=f'Bearer {token_firebase()}')
		self.assertEqual(client.get('/api/v1/usuarios/me/').status_code, 401)
