from pathlib import Path
import environ
import os

env = environ.Env(
	DEBUG=(bool, False),
	SECRET_KEY=(str, ''),
	ALLOWED_HOSTS=(list, []),
	DB_ENGINE=(str, 'django.db.backends.sqlite3'),
	DB_NAME=(str, 'db.sqlite3'),
)

BASE_DIR = Path(__file__).resolve().parent.parent
environ.Env.read_env(os.path.join(BASE_DIR, '.env'))

SECRET_KEY = env('SECRET_KEY', default='django-insecure-change-me-in-production')
DEBUG = env('DEBUG', default=True)
ALLOWED_HOSTS = env('ALLOWED_HOSTS', default=['localhost', '127.0.0.1', '.onrender.com'])

# Render termina TLS en su proxy: sin esto, build_absolute_uri genera URLs http:// y el
# navegador bloquea las imágenes en el frontend https (contenido mixto).
if not DEBUG:
	SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

INSTALLED_APPS = [
	'django.contrib.admin',
	'django.contrib.auth',
	'django.contrib.contenttypes',
	'django.contrib.sessions',
	'django.contrib.messages',
	'django.contrib.staticfiles',

	'rest_framework',
	'rest_framework_simplejwt',
	'corsheaders',
	'django_filters',
	'drf_spectacular',

	'core',
	'usuarios',
	'proyectos',
	'convenios',
	'seguimiento',
	'reportes',
	'auditoria',
	'formatos',
	'iot',
]

MIDDLEWARE = [
	# Primero, para medir la petición completa (incluye la compresión).
	'core.middleware.PeticionesLentasMiddleware',
	'django.middleware.security.SecurityMiddleware',
	# Comprime las respuestas JSON (los listados bajan ~70-80 %). Va arriba para comprimir
	# el cuerpo ya final; no reemplaza nada si la respuesta ya trae Content-Encoding.
	'django.middleware.gzip.GZipMiddleware',
	'corsheaders.middleware.CorsMiddleware',
	'django.contrib.sessions.middleware.SessionMiddleware',
	'django.middleware.common.CommonMiddleware',
	'django.middleware.csrf.CsrfViewMiddleware',
	'django.contrib.auth.middleware.AuthenticationMiddleware',
	'django.contrib.messages.middleware.MessageMiddleware',
	'django.middleware.clickjacking.XFrameOptionsMiddleware',
	'auditoria.middleware.AuditoriaMiddleware',
]

ROOT_URLCONF = 'proyecto_vinculacion_universidad.urls'

TEMPLATES = [
	{
		'BACKEND': 'django.template.backends.django.DjangoTemplates',
		'DIRS': [],
		'APP_DIRS': True,
		'OPTIONS': {
			'context_processors': [
				'django.template.context_processors.request',
				'django.contrib.auth.context_processors.auth',
				'django.contrib.messages.context_processors.messages',
			],
		},
	},
]

WSGI_APPLICATION = 'proyecto_vinculacion_universidad.wsgi.application'

db_engine = env('DB_ENGINE', default='django.db.backends.sqlite3')
db_name = env('DB_NAME', default='db.sqlite3')

DATABASES_DEFAULT = {
	'ENGINE': db_engine,
	'NAME': BASE_DIR / db_name if 'sqlite' in db_engine else db_name,
}
if env('DATABASE_URL', default=''):
	# env.db() lee el VALOR de la variable; db_url_config('DATABASE_URL') recibía el texto literal y caía en SQLite.
	DATABASES_DEFAULT = env.db('DATABASE_URL')
	# CONN_MAX_AGE=0: la conexión a Neon se cierra al terminar cada petición.
	# Django solo revisa la antigüedad de una conexión al empezar o terminar una petición, así
	# que con cualquier valor > 0 la conexión de la última petición queda abierta (sin límite de
	# tiempo) hasta que llegue otra o se detenga el proceso. Con 0 no quedan conexiones ociosas
	# cuando no hay tráfico. Se puede subir con la variable de entorno CONN_MAX_AGE (segundos)
	# para ahorrar la apertura TLS en cada petición; CONN_HEALTH_CHECKS descarta entonces las
	# conexiones que Neon haya cerrado al suspender la base.
	DATABASES_DEFAULT['CONN_MAX_AGE'] = env.int('CONN_MAX_AGE', default=0)
	DATABASES_DEFAULT['CONN_HEALTH_CHECKS'] = True

DATABASES = {'default': DATABASES_DEFAULT}

AUTH_PASSWORD_VALIDATORS = [
	{'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
	{'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
	{'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
	{'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'es-ec'
TIME_ZONE = 'America/Guayaquil'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

SPECKIT_PATH = BASE_DIR / 'specs'

FRONTEND_URL = env('FRONTEND_URL', default='http://localhost:5173').rstrip('/')
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = env('CORS_ALLOWED_ORIGINS', default=[
	FRONTEND_URL,
	'http://localhost:3000',
	'http://127.0.0.1:3000',
	'http://localhost:5173',
	'http://127.0.0.1:5173',
])
CSRF_TRUSTED_ORIGINS = env('CSRF_TRUSTED_ORIGINS', default=[FRONTEND_URL])

REST_FRAMEWORK = {
	'DEFAULT_AUTHENTICATION_CLASSES': (
		'usuarios.autenticacion.AuthServiceJWTAuthentication',
	),
	'DEFAULT_PERMISSION_CLASSES': (
		'rest_framework.permissions.IsAuthenticated',
	),
	'DEFAULT_PAGINATION_CLASS': 'core.utils.FlexiblePageNumberPagination',
	'PAGE_SIZE': 10,
	'DEFAULT_FILTER_BACKENDS': (
		'django_filters.rest_framework.DjangoFilterBackend',
		'rest_framework.filters.SearchFilter',
		'rest_framework.filters.OrderingFilter',
	),
	'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
	# HU-27: una medición cada 30 s por dispositivo (iot.throttling.MedicionDispositivoThrottle).
	'DEFAULT_THROTTLE_RATES': {
		'iot_medicion': env('IOT_THROTTLE_MEDICION', default='1/30s'),
	},
}

# --- Autenticación delegada -------------------------------------------------
# La API principal NO emite tokens: solo valida los del proveedor de identidad.
#   propio   -> auth-service, con su clave pública RSA (AUTH_PUBLIC_KEY)
#   firebase -> Firebase Authentication, con las claves públicas de Google
AUTH_PROVEEDOR = env('AUTH_PROVEEDOR', default='propio')
if AUTH_PROVEEDOR not in ('propio', 'firebase'):
	raise RuntimeError('AUTH_PROVEEDOR debe ser "propio" o "firebase".')
FIREBASE_PROJECT_ID = env('FIREBASE_PROJECT_ID', default='')
if AUTH_PROVEEDOR == 'firebase' and not FIREBASE_PROJECT_ID:
	raise RuntimeError('FIREBASE_PROJECT_ID es obligatorio cuando AUTH_PROVEEDOR=firebase.')
# Solo para desarrollo: se ignora con DEBUG=False (usuarios/tokens.py).
FIREBASE_AUTH_EMULATOR_HOST = env('FIREBASE_AUTH_EMULATOR_HOST', default='')
AUTH_PUBLIC_KEY = env('AUTH_PUBLIC_KEY', default='').replace('\\n', '\n').strip()

SIMPLE_JWT = {
	'ALGORITHM': 'RS256',
	'SIGNING_KEY': None,
	'VERIFYING_KEY': AUTH_PUBLIC_KEY or None,
	'AUDIENCE': env('AUTH_AUDIENCE', default='vinculacion-api'),
	'ISSUER': env('AUTH_ISSUER', default='vinculacion-auth'),
	'USER_ID_CLAIM': 'sub',
	'USER_ID_FIELD': 'id',
}

SPECTACULAR_SETTINGS = {
	'TITLE': 'Sistema de Vinculacion API',
	'DESCRIPTION': 'API para gestion, monitoreo y evaluacion de proyectos de vinculacion y convenios interinstitucionales.',
	'VERSION': '1.0.0',
	'SERVE_INCLUDE_SCHEMA': False,
	'COMPONENT_SPLIT_REQUEST': True,
}

# --- IoT (Módulo 2) ------------------------------------------------------------
# Un dispositivo está "En línea" si su última lectura tiene a lo sumo estos minutos.
IOT_MINUTOS_EN_LINEA = env.int('IOT_MINUTOS_EN_LINEA', default=5)
# Dónde se reciben y guardan las mediciones (iot/servicio_mediciones.py):
#   propio -> esta API | aws -> servicio IoT independiente (docs/arquitectura/servicio-iot.md)
IOT_PROVEEDOR = env('IOT_PROVEEDOR', default='propio')
if IOT_PROVEEDOR not in ('propio', 'aws'):
	raise RuntimeError('IOT_PROVEEDOR debe ser "propio" o "aws".')
IOT_SERVICIO_URL = env('IOT_SERVICIO_URL', default='').strip().rstrip('/')
IOT_SERVICIO_CLAVE = env('IOT_SERVICIO_CLAVE', default='').strip()
if IOT_PROVEEDOR == 'aws' and not (IOT_SERVICIO_URL.startswith('http') and len(IOT_SERVICIO_CLAVE) >= 32):
	raise RuntimeError('IOT_PROVEEDOR=aws necesita IOT_SERVICIO_URL e IOT_SERVICIO_CLAVE (32 caracteres o más).')

ANTHROPIC_API_KEY = env('ANTHROPIC_API_KEY', default='')
ANTHROPIC_MODEL = env('ANTHROPIC_MODEL', default='claude-sonnet-4-6')

# --- Rendimiento ----------------------------------------------------------------
# Peticiones que superen este tiempo quedan en el log con su número de consultas SQL.
PETICION_LENTA_MS = env.int('PETICION_LENTA_MS', default=800)

LOGGING = {
	'version': 1,
	'disable_existing_loggers': False,
	'handlers': {'console': {'class': 'logging.StreamHandler'}},
	'loggers': {
		'rendimiento': {'handlers': ['console'], 'level': 'WARNING', 'propagate': False},
	},
}
