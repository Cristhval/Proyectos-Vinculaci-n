from django.apps import AppConfig


class CuentasConfig(AppConfig):
	default_auto_field = 'django.db.models.BigAutoField'
	name = 'cuentas'
	verbose_name = 'Cuentas de acceso'

	def ready(self):
		from django.db.models.signals import post_delete, post_save
		from cuentas.servicios.identidad import al_borrar_cuenta, al_guardar_cuenta

		post_save.connect(al_guardar_cuenta, sender='cuentas.Cuenta', dispatch_uid='identidad_guardar')
		post_delete.connect(al_borrar_cuenta, sender='cuentas.Cuenta', dispatch_uid='identidad_borrar')
