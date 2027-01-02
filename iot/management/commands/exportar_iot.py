"""Copia los dispositivos y su historial al servicio IoT de AWS. Se puede repetir sin riesgo.

    python manage.py exportar_iot --simular   # solo muestra lo que haría
    python manage.py exportar_iot

No copia tokens: esta API solo conoce su hash, así que el ESP32 conserva el que ya tiene.
"""
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from iot.models import DispositivoIoT
from iot.servicio_mediciones import FabricaServicioMediciones, ServicioIoTNoDisponible


class Command(BaseCommand):
	help = 'Copia los dispositivos y sus mediciones al servicio IoT de AWS.'

	def add_arguments(self, parser):
		parser.add_argument('--simular', action='store_true', help='Muestra los dispositivos sin escribir en AWS.')

	def handle(self, *args, **options):
		if settings.IOT_PROVEEDOR != 'aws':
			self.stdout.write('IOT_PROVEEDOR no es "aws": no hay nada que copiar.')
			return
		servicio = FabricaServicioMediciones.obtener()
		fallidos = 0
		for dispositivo in DispositivoIoT.objects.select_related('proyecto').order_by('pk'):
			try:
				if options['simular']:
					mediciones = dispositivo.mediciones.count()
				else:
					servicio.publicar(dispositivo)
					mediciones = servicio.importar(dispositivo)
				self.stdout.write(f'  {dispositivo.pk} {dispositivo.identificador}: {mediciones} mediciones')
			except ServicioIoTNoDisponible:
				fallidos += 1
				self.stderr.write(f'  {dispositivo.pk} {dispositivo.identificador}: no se copió')
		if fallidos:
			raise CommandError(f'{fallidos} dispositivo(s) no se copiaron. Revisa IOT_SERVICIO_URL e IOT_SERVICIO_CLAVE y repite.')
		self.stdout.write(self.style.SUCCESS('Simulación terminada.' if options['simular'] else 'Dispositivos copiados.'))
