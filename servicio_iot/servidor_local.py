"""Ejecuta la Lambda en local con un DynamoDB simulado en memoria. No usa ninguna cuenta de AWS.

	IOT_SERVICIO_CLAVE=<32 caracteres o más> python servidor_local.py   # http://127.0.0.1:8002
"""
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

# Credenciales falsas: aunque moto fallara, no se podría tocar una cuenta real.
os.environ.update(
	AWS_ACCESS_KEY_ID='local', AWS_SECRET_ACCESS_KEY='local', AWS_SESSION_TOKEN='local',
	AWS_DEFAULT_REGION='us-east-2', TABLA='vinculacion-iot',
)
sys.path.insert(0, str(Path(__file__).parent / 'src'))

import boto3  # noqa: E402
from moto import mock_aws  # noqa: E402

WEB = os.environ.get('ORIGEN_WEB', 'http://localhost:5173')


def crear_tabla():
	"""La misma tabla de template.yaml."""
	return boto3.resource('dynamodb').create_table(
		TableName=os.environ['TABLA'], BillingMode='PAY_PER_REQUEST',
		AttributeDefinitions=[{'AttributeName': n, 'AttributeType': 'S'} for n in ('pk', 'sk', 'token_hash')],
		KeySchema=[{'AttributeName': 'pk', 'KeyType': 'HASH'}, {'AttributeName': 'sk', 'KeyType': 'RANGE'}],
		GlobalSecondaryIndexes=[{
			'IndexName': 'por_token', 'KeySchema': [{'AttributeName': 'token_hash', 'KeyType': 'HASH'}],
			'Projection': {'ProjectionType': 'KEYS_ONLY'},
		}],
	)


class Puente(BaseHTTPRequestHandler):
	"""Traduce HTTP al evento que API Gateway entrega a la Lambda."""

	def _atender(self):
		from app import manejador

		url = urlsplit(self.path)
		cuerpo = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
		respuesta = manejador({
			'rawPath': url.path, 'headers': dict(self.headers), 'body': cuerpo,
			'queryStringParameters': dict(parse_qsl(url.query)),
			'requestContext': {'http': {'method': self.command}},
		}, None)
		self.send_response(respuesta['statusCode'])
		datos = respuesta.get('body', '').encode()
		for nombre, valor in {
			**respuesta.get('headers', {}), 'Content-Length': str(len(datos)),
			'Access-Control-Allow-Origin': WEB, 'Access-Control-Allow-Headers': 'authorization,content-type',
		}.items():
			self.send_header(nombre, valor)
		self.end_headers()
		self.wfile.write(datos)

	do_GET = do_POST = do_PUT = do_OPTIONS = _atender


if __name__ == '__main__':
	with mock_aws():
		crear_tabla()
		puerto = int(os.environ.get('PUERTO', '8002'))
		print(f'Servicio IoT local en http://127.0.0.1:{puerto}', flush=True)
		ThreadingHTTPServer(('127.0.0.1', puerto), Puente).serve_forever()
