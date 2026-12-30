"""Cuentas ficticias para las pruebas de aceptación (Playwright) del Módulo 1.

Uso (lo ejecuta ``frontend/playwright.config.ts`` sobre una base SQLite temporal):

    E2E_PASSWORD=<contraseña de prueba> python manage.py sembrar_e2e

- Crea una cuenta por rol: ``e2e_admin``, ``e2e_coordinador``, ``e2e_docente``, ``e2e_estudiante``
  y ``e2e_directivo``, con correos del subdominio ficticio ``prueba.unl.edu.ec``.
- No tiene contraseña por defecto: se lee de ``E2E_PASSWORD``. Nunca uses credenciales reales.
- Solo funciona con ``DEBUG=True`` para que no se pueda ejecutar en producción.
"""
import os

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from cuentas.models import Cuenta, Rol
from cuentas.servicios.identidad import obtener_directorio

ROLES = (
	('e2e_admin', Rol.ADMIN, 'Admin'),
	('e2e_coordinador', Rol.COORDINADOR, 'Coordinador'),
	('e2e_docente', Rol.DOCENTE, 'Docente'),
	('e2e_estudiante', Rol.ESTUDIANTE, 'Estudiante'),
	('e2e_directivo', Rol.DIRECTIVO, 'Directivo'),
)


class Command(BaseCommand):
	help = 'Crea (o reinicia) las cuentas ficticias por rol de las pruebas E2E. Solo con DEBUG=True.'

	def handle(self, *args, **options):
		if not settings.DEBUG:
			raise CommandError('sembrar_e2e solo se ejecuta con DEBUG=True (entorno local de pruebas).')
		password = os.environ.get('E2E_PASSWORD', '')
		if len(password) < 8:
			raise CommandError('Define E2E_PASSWORD (mínimo 8 caracteres) con una contraseña de prueba.')

		for indice, (username, rol, nombre) in enumerate(ROLES, start=1):
			cuenta, creada = Cuenta.objects.get_or_create(
				username=username,
				defaults={
					'email': f'{username.replace("_", ".")}@prueba.unl.edu.ec', 'rol': rol,
					'first_name': nombre, 'last_name': 'E2E', 'email_verificado': True,
					'documento_identidad': f'990000000{indice}',
				},
			)
			cuenta.rol = rol
			cuenta.is_active = True
			cuenta.email_verificado = True
			cuenta.save()
			obtener_directorio().fijar_contrasena(cuenta, password)
			self.stdout.write(f'  {"+" if creada else "="} {username} ({rol})')
