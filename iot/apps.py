from django.apps import AppConfig


class IotConfig(AppConfig):
	default_auto_field = 'django.db.models.BigAutoField'
	name = 'iot'
	verbose_name = 'Dispositivos IoT'

	def ready(self):
		from . import sincronizacion  # noqa: F401  (conecta las señales)
