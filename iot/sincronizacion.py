"""Avisa al servicio de mediciones de cada cambio (patrón Observer).

Si el servicio no responde, la excepción deshace el cambio local: un token revocado aquí no puede
seguir valiendo allá. Por eso las operaciones que emiten estas señales van en una transacción.
"""
import logging

from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from proyectos.signals import monitoreo_cambiado

from .models import DispositivoIoT
from .servicio_mediciones import FabricaServicioMediciones, ServicioIoTNoDisponible
from .signals import dispositivo_accion

log = logging.getLogger(__name__)
SOLO_LOCALES = {'nombre', 'descripcion'}


@receiver(post_save, sender=DispositivoIoT)
def publicar_guardado(sender, instance, raw=False, update_fields=None, **kwargs):
	if raw or (update_fields and set(update_fields) <= SOLO_LOCALES):
		return
	FabricaServicioMediciones.obtener().publicar(instance)


@receiver(dispositivo_accion)
def publicar_accion(sender, dispositivo, **kwargs):
	FabricaServicioMediciones.obtener().publicar(dispositivo)


@receiver(monitoreo_cambiado)
def publicar_monitoreo(sender, proyecto, **kwargs):
	servicio = FabricaServicioMediciones.obtener()
	for dispositivo in DispositivoIoT.objects.filter(proyecto=proyecto, activo=True):
		dispositivo.proyecto = proyecto
		servicio.publicar(dispositivo)


@receiver(post_delete, sender=DispositivoIoT)
def publicar_eliminado(sender, instance, **kwargs):
	"""Al borrar un proyecto sus equipos dejan de ser aceptados. Un fallo no impide el borrado."""
	instance.activo, instance.token_hash = False, ''
	try:
		FabricaServicioMediciones.obtener().publicar(instance)
	except ServicioIoTNoDisponible:
		log.error('El dispositivo %s se eliminó aquí, pero sigue activo en el servicio IoT.', instance.identificador)
