"""Doble en memoria de ``firebase_admin.auth`` con las operaciones que usa el servicio.

El comportamiento real se comprueba aparte contra el emulador oficial (frontend/e2e-firebase).
"""
from types import SimpleNamespace

from firebase_admin import auth
from firebase_admin.exceptions import UnavailableError


class FirebaseFalso:
	UserNotFoundError = auth.UserNotFoundError
	EmailAlreadyExistsError = auth.EmailAlreadyExistsError
	UidAlreadyExistsError = auth.UidAlreadyExistsError
	InvalidIdTokenError = auth.InvalidIdTokenError
	CertificateFetchError = auth.CertificateFetchError

	def __init__(self):
		self.usuarios = {}
		self.revocados = []
		self.tokens = {}
		self.caido = False

	def _comprobar(self, uid, email):
		if self.caido:
			raise UnavailableError('sin servicio')
		if any(u.email == email and u.uid != uid for u in self.usuarios.values()):
			raise auth.EmailAlreadyExistsError('ocupado', None, None)

	def create_user(self, uid=None, email=None, app=None, **campos):
		self._comprobar(uid, email)
		if uid in self.usuarios:
			raise auth.UidAlreadyExistsError('existe', None, None)
		self.usuarios[uid] = SimpleNamespace(
			uid=uid, email=email, password=None, custom_claims=None, provider_data=[], **campos,
		)
		return self.usuarios[uid]

	def update_user(self, uid, app=None, **campos):
		self._comprobar(uid, campos.get('email', object()))
		usuario = self.get_user(uid)
		if 'password' in campos:
			usuario.provider_data = [SimpleNamespace(provider_id='password')]
		for campo, valor in campos.items():
			setattr(usuario, campo, valor)
		return usuario

	def get_user(self, uid, app=None):
		if uid not in self.usuarios:
			raise auth.UserNotFoundError('no existe')
		return self.usuarios[uid]

	def get_user_by_email(self, email, app=None):
		for usuario in self.usuarios.values():
			if usuario.email == email:
				return usuario
		raise auth.UserNotFoundError('no existe')

	def delete_user(self, uid, app=None):
		self.get_user(uid)
		del self.usuarios[uid]

	def revoke_refresh_tokens(self, uid, app=None):
		self.revocados.append(uid)

	def create_custom_token(self, uid, app=None):
		return f'pase-{uid}'.encode()

	def verify_id_token(self, token, app=None, **_):
		if token not in self.tokens:
			raise auth.InvalidIdTokenError('inválido')
		return self.tokens[token]
