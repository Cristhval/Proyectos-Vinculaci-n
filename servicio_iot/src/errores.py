"""Errores del servicio; ``app.py`` los convierte en respuestas HTTP con el formato de la API."""


class ErrorServicio(Exception):
	codigo = 400

	def __init__(self, mensaje, datos=None, cabeceras=None):
		super().__init__(mensaje)
		self.datos = datos
		self.cabeceras = cabeceras or {}


class NoAutenticado(ErrorServicio):
	codigo = 401


class AccesoDenegado(ErrorServicio):
	codigo = 403


class NoEncontrado(ErrorServicio):
	codigo = 404


class DemasiadasMediciones(ErrorServicio):
	codigo = 429


class NoDisponible(ErrorServicio):
	codigo = 503
