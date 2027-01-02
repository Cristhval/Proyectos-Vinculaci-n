"""Acceso a DynamoDB (patrón Repository). Una sola tabla:

	pk = DISP#<id>   sk = PERFIL         copia mínima del dispositivo y su última lectura
	pk = DISP#<id>   sk = MED#<fecha>    una medición

El índice ``por_token`` (token_hash) encuentra el dispositivo que envía.
"""
from datetime import datetime, timedelta
from decimal import Decimal

from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

from dominio import INTERVALO_MINIMO, VARIABLES, a_texto, id_medicion
from errores import DemasiadasMediciones, NoDisponible

PERFIL = 'PERFIL'
INDICADORES = ('activo', 'monitoreo_activo', *(v[1] for v in VARIABLES))
CAMPOS = tuple(v[0] for v in VARIABLES)


def _pk(dispositivo_id):
	return f'DISP#{dispositivo_id}'


def _item_medicion(dispositivo_id, momento, valores):
	return {
		'pk': _pk(dispositivo_id), 'sk': f'MED#{a_texto(momento)}',
		**{campo: Decimal(str(valor)) for campo, valor in valores.items()},
	}


def _a_medicion(item):
	dispositivo_id, fecha = int(item['pk'][5:]), item['sk'][4:]
	return {
		'id': id_medicion(datetime.fromisoformat(fecha)),
		'dispositivo': dispositivo_id,
		**{campo: float(item[campo]) if campo in item else None for campo in CAMPOS},
		'fecha_hora': fecha,
	}


class RepositorioIoT:
	def __init__(self, tabla):
		self._tabla = tabla
		self._cliente = tabla.meta.client  # acepta tipos de Python, igual que la tabla

	# --- Dispositivos -------------------------------------------------------------

	def guardar_dispositivo(self, dispositivo_id, token_hash, indicadores):
		"""Crea o actualiza la copia. No toca la última lectura ni las mediciones."""
		asignar = [f'{campo} = :{campo}' for campo in INDICADORES]
		valores = {f':{campo}': indicadores[campo] for campo in INDICADORES}
		expresion = 'SET ' + ', '.join(asignar)
		if token_hash:
			expresion += ', token_hash = :token_hash'
			valores[':token_hash'] = token_hash
		else:
			expresion += ' REMOVE token_hash'
		self._tabla.update_item(
			Key={'pk': _pk(dispositivo_id), 'sk': PERFIL},
			UpdateExpression=expresion, ExpressionAttributeValues=valores,
		)

	def buscar_por_token(self, token_hash):
		encontrados = self._tabla.query(
			IndexName='por_token', KeyConditionExpression=Key('token_hash').eq(token_hash), Limit=1,
		)['Items']
		if not encontrados:
			return None
		# El índice se actualiza con un pequeño retraso: la copia principal confirma que el token sigue vigente.
		clave = {'pk': encontrados[0]['pk'], 'sk': PERFIL}
		dispositivo = self._tabla.get_item(Key=clave, ConsistentRead=True).get('Item')
		if not dispositivo or dispositivo.get('token_hash') != token_hash or not dispositivo['activo']:
			return None
		return {**dispositivo, 'id': int(dispositivo['pk'][5:])}

	def ultimas_lecturas(self, ids):
		claves = [{'pk': _pk(i), 'sk': PERFIL} for i in dict.fromkeys(ids)]
		lecturas = {}
		for inicio in range(0, len(claves), 100):
			pendientes = {self._tabla.name: {'Keys': claves[inicio:inicio + 100]}}
			while pendientes:
				respuesta = self._cliente.batch_get_item(RequestItems=pendientes)
				for item in respuesta['Responses'].get(self._tabla.name, []):
					lecturas[item['pk'][5:]] = item.get('ultima_lectura')
				pendientes = respuesta.get('UnprocessedKeys')
		return lecturas

	# --- Mediciones -----------------------------------------------------------------

	def registrar(self, dispositivo, valores, momento):
		"""Guarda la medición y la última lectura a la vez, como máximo una cada 30 s.

		La condición la evalúa DynamoDB, así que el límite vale aunque haya varias Lambdas.
		"""
		try:
			self._cliente.transact_write_items(TransactItems=[
				{'Update': {
					'TableName': self._tabla.name,
					'Key': {'pk': dispositivo['pk'], 'sk': PERFIL},
					'UpdateExpression': 'SET ultima_lectura = :ahora, ultimo_envio = :ahora',
					'ConditionExpression':
						'token_hash = :token AND (attribute_not_exists(ultimo_envio) OR ultimo_envio <= :limite)',
					'ExpressionAttributeValues': {
						':ahora': a_texto(momento),
						':limite': a_texto(momento - INTERVALO_MINIMO),
						':token': dispositivo['token_hash'],
					},
				}},
				{'Put': {'TableName': self._tabla.name, 'Item': _item_medicion(dispositivo['id'], momento, valores)}},
			])
		except ClientError as error:
			if error.response['Error']['Code'] != 'TransactionCanceledException':
				raise
			if 'ConditionalCheckFailed' in str(error):
				raise self._demasiadas(dispositivo, momento) from None
			raise NoDisponible('No se pudo guardar la medición. Reintente en unos segundos.') from error
		return _a_medicion(_item_medicion(dispositivo['id'], momento, valores))

	@staticmethod
	def _demasiadas(dispositivo, momento):
		espera = INTERVALO_MINIMO
		if dispositivo.get('ultimo_envio'):
			espera -= momento - datetime.fromisoformat(dispositivo['ultimo_envio'])
		segundos = min(30, max(1, -(-espera // timedelta(seconds=1))))
		return DemasiadasMediciones(
			f'Demasiadas mediciones: espere {segundos} s antes de enviar otra (máximo 1 cada 30 s).',
			cabeceras={'Retry-After': str(segundos)},
		)

	def historial(self, dispositivo_id, desde, hasta, pagina, tamano, contar):
		"""Mediciones más recientes primero. Devuelve ``(mediciones, total)``."""
		inicio = f'MED#{a_texto(desde)}' if desde else 'MED#'
		fin = f'MED#{a_texto(hasta)}' if hasta else 'MED#~'
		if inicio > fin:
			return [], 0
		consulta = {
			'KeyConditionExpression': Key('pk').eq(_pk(dispositivo_id)) & Key('sk').between(inicio, fin),
			'ScanIndexForward': False,
		}
		necesarias, leidas = pagina * tamano, []
		while True:
			respuesta = self._tabla.query(**consulta, Limit=necesarias - len(leidas))
			leidas += respuesta['Items']
			siguiente = respuesta.get('LastEvaluatedKey')
			if not siguiente or len(leidas) >= necesarias:
				break
			consulta['ExclusiveStartKey'] = siguiente
		total = len(leidas)
		while contar and siguiente:
			respuesta = self._tabla.query(**{**consulta, 'ExclusiveStartKey': siguiente}, Select='COUNT')
			total += respuesta['Count']
			siguiente = respuesta.get('LastEvaluatedKey')
		return [_a_medicion(item) for item in leidas[necesarias - tamano:]], total

	def importar(self, dispositivo_id, mediciones):
		"""Copia mediciones antiguas. Repetirlo no las duplica: la fecha es la clave."""
		with self._tabla.batch_writer(overwrite_by_pkeys=['pk', 'sk']) as lote:
			for momento, valores in mediciones:
				lote.put_item(Item=_item_medicion(dispositivo_id, momento, valores))
		try:
			self._tabla.update_item(
				Key={'pk': _pk(dispositivo_id), 'sk': PERFIL},
				UpdateExpression='SET ultima_lectura = :fecha',
				ConditionExpression='attribute_exists(pk) AND (attribute_not_exists(ultima_lectura) OR ultima_lectura < :fecha)',
				ExpressionAttributeValues={':fecha': a_texto(max(momento for momento, _ in mediciones))},
			)
		except self._cliente.exceptions.ConditionalCheckFailedException:
			pass  # ya había una lectura más reciente
