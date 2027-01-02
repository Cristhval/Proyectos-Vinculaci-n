"""Reglas de las mediciones (HU-27), sin depender de AWS."""
import math
from datetime import date, datetime, time, timedelta, timezone

from errores import ErrorServicio

INTERVALO_MINIMO = timedelta(seconds=30)  # una medición cada 30 s por dispositivo
ECUADOR = timezone(timedelta(hours=-5))  # sin horario de verano

# (campo, indicador del dispositivo, mínimo, máximo, unidad, nombre)
VARIABLES = (
	('temperatura', 'mide_temperatura', -40, 80, '°C', 'La temperatura'),
	('humedad', 'mide_humedad', 0, 100, '%', 'La humedad'),
	('co2', 'mide_co2', 0, 10000, 'ppm', 'El CO₂'),
)


def _numero(valor):
	"""float finito o None. Rechaza booleanos, texto no numérico, NaN e infinito."""
	if isinstance(valor, bool):
		return None
	try:
		numero = float(valor)
	except (TypeError, ValueError, OverflowError):
		return None
	return numero if math.isfinite(numero) else None


def validar_medicion(dispositivo, datos):
	"""Devuelve ``(valores, ignoradas)`` o lanza ``ErrorServicio`` (400)."""
	if not isinstance(datos, dict):
		raise ErrorServicio('El cuerpo debe ser un objeto JSON con temperatura, humedad y/o co2.')
	valores, errores, ignoradas = {}, {}, []
	for campo, indicador, minimo, maximo, unidad, nombre in VARIABLES:
		if datos.get(campo) is None:
			continue
		if not dispositivo[indicador]:
			ignoradas.append(campo)
			continue
		numero = _numero(datos[campo])
		if numero is None:
			errores[campo] = f'{nombre} debe ser un número.'
		elif not minimo <= numero <= maximo:
			errores[campo] = f'{nombre} debe estar entre {minimo} y {maximo} {unidad} (se recibió {numero:g}).'
		else:
			valores[campo] = numero
	if errores:
		raise ErrorServicio(next(iter(errores.values())), errores)
	if not valores:
		medibles = ', '.join(campo for campo, indicador, *_ in VARIABLES if dispositivo[indicador])
		raise ErrorServicio(f'La medición no trae ningún valor de las variables que mide el dispositivo: {medibles}.')
	return valores, ignoradas


def a_texto(momento):
	"""ISO 8601 en UTC y de ancho fijo: el orden alfabético es el cronológico."""
	return momento.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ')


def leer_fecha(valor, fin_del_dia=False):
	"""Acepta AAAA-MM-DD (día completo en Ecuador) o ISO 8601 con hora."""
	try:
		if len(valor) == 10:
			momento = datetime.combine(date.fromisoformat(valor), time.max if fin_del_dia else time.min)
		else:
			momento = datetime.fromisoformat(valor)
		if momento.tzinfo is None:
			momento = momento.replace(tzinfo=ECUADOR)
		return momento.astimezone(timezone.utc)
	except (ValueError, TypeError, OverflowError):
		raise ErrorServicio(
			'Fecha inválida. Use AAAA-MM-DD o fecha y hora ISO 8601 en "desde" y "hasta".'
		) from None


def id_medicion(momento):
	"""Microsegundos desde 1970: único por dispositivo y exacto como número en JavaScript."""
	return (momento - datetime(1970, 1, 1, tzinfo=timezone.utc)) // timedelta(microseconds=1)
