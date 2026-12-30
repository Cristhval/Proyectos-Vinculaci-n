"""Copia las cuentas a Firebase con su mismo número, rol y estado. Se puede repetir sin riesgo.

    python manage.py exportar_firebase --simular   # solo muestra lo que haría
    python manage.py exportar_firebase

Las contraseñas no se copian: Django usa más rondas de hash de las que Firebase admite. Cada persona
crea la suya con «¿Olvidaste tu contraseña?». Las cuentas de demostración reciben la de su variable
``SEED_<ROL>_PASSWORD`` solo si todavía no tienen contraseña en Firebase.
"""
import os

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from cuentas.management.commands.sembrar_cuentas import SEMILLA
from cuentas.models import Cuenta
from cuentas.servicios.fachada import AuthError
from cuentas.servicios.identidad import obtener_directorio


class Command(BaseCommand):
	help = 'Copia las cuentas a Firebase Authentication (sin contraseñas).'

	def add_arguments(self, parser):
		parser.add_argument('--simular', action='store_true', help='Muestra las cuentas sin escribir en Firebase.')

	def handle(self, *args, **options):
		if settings.AUTH_PROVEEDOR != 'firebase':
			self.stdout.write('AUTH_PROVEEDOR no es "firebase": no hay nada que copiar.')
			return
		directorio = obtener_directorio()
		claves = {username: os.environ.get(f'SEED_{rol.upper()}_PASSWORD', '') for username, rol, *_ in SEMILLA}
		copiadas, fallidas = 0, 0
		for cuenta in Cuenta.objects.order_by('pk'):
			estado = 'activa' if cuenta.is_active else 'inactiva'
			self.stdout.write(f'  {cuenta.pk} {cuenta.username} ({cuenta.rol}, {estado})')
			if options['simular']:
				copiadas += 1
				continue
			try:
				directorio.publicar(cuenta)
				clave = claves.get(cuenta.username)
				if clave and not directorio.tiene_contrasena(cuenta):
					directorio.fijar_contrasena(cuenta, clave)
				copiadas += 1
			except AuthError as error:
				fallidas += 1
				self.stderr.write(f'    no se copió: {error.mensaje}')
		verbo = 'se copiarían' if options['simular'] else 'copiadas'
		self.stdout.write(self.style.SUCCESS(f'Cuentas {verbo}: {copiadas}'))
		if fallidas:
			raise CommandError(f'{fallidas} cuenta(s) no se copiaron. Corrige el motivo y repite el comando.')
