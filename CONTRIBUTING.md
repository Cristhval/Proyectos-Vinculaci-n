# Guia de Contribucion

Gracias por tu interes en contribuir al Sistema de Gestion de Proyectos de Vinculacion.

## Como Reportar Bugs

1. Busca issues existentes para evitar duplicados
2. Crea un nuevo issue con la etiqueta `bug`
3. Incluye:
   - Descripcion clara del problema
   - Pasos para reproducir
   - Comportamiento esperado vs comportamiento actual
   - Entorno (SO, navegador, version Python, version Node)

## Como Proponer Funcionalidades

1. Crea un issue con la etiqueta `enhancement`
2. Describe la funcionalidad, su justificacion y caso de uso esperado
3. Si es posible, incluye wireframes o mockups

## Proceso de Pull Request

1. Haz fork del repositorio
2. Crea una rama corta desde `main`, una por tarea:
   ```bash
   git checkout main
   git pull
   git checkout -b feature/nombre-funcionalidad
   ```
3. Desarrolla tu cambio siguiendo los estandares del proyecto
4. Realiza commits con el formato Conventional Commits
5. Ejecuta las pruebas en local (ver la seccion siguiente)
6. Push de tu rama y crea un PR hacia `main`
7. Espera a que las pruebas automaticas terminen en verde y a que un companero apruebe
8. Une el PR y borra la rama

## Pruebas

GitHub Actions ejecuta estas comprobaciones en cada PR hacia `main`
(`.github/workflows/pruebas.yml`). Para correrlas antes en local, desde la raiz:

```bash
python manage.py test                                              # API principal
cd auth_service && python manage.py test                           # auth-service
cd frontend && npm run lint && npm test && npm run build           # Frontend
cd frontend && npm run test:e2e                                    # Extremo a extremo
```

Una prueba marcada como fallo esperado (`@expectedFailure`, `it.fails` o `test.fail`)
describe un bug conocido. Al corregir el bug, quita la marca en el mismo PR: si no,
la prueba pasa sin que se espere y la suite falla.

## Formato de Commits

```
<tipo>(<alcance>): <descripcion corta>

Tipos: feat, fix, refactor, docs, style, test, perf, build, ci, chore
```

### Ejemplos

```
feat(proyectos): agregar filtro por estado de proyecto
fix(auth): corregir refresh token expirado
refactor(convenios): extraer logica a services.py
docs: actualizar guia de instalacion
style(dashboard): actualizar colores de badges
test(proyectos): agregar tests de validacion de proyecto
```

## Estandares de Codigo

### Backend (Python/Django)

- Seguir PEP 8 (4 espacios de indentacion, lineas max 79 caracteres)
- Usar docstrings en modelos, views y serializers
- Separar logica de negocio en `services.py`
- Crear tests para nuevas funcionalidades
- Nomenclatura: `snake_case` para funciones/variables, `PascalCase` para clases

### Frontend (React/TypeScript)

- Usar TypeScript estricto (evitar `any`)
- Componentes funcionales con hooks
- Tailwind CSS para estilos
- Nomenclatura: `PascalCase` para componentes, `camelCase` para funciones/variables
- Un componente por archivo

## Branching Strategy

- `main`: Codigo completo y estable; todo entra por PR
- `feature/*`: Nuevas funcionalidades
- `fix/*`: Correccion de bugs
- `docs/*`, `test/*`, `ci/*`: Documentacion, pruebas y automatizacion
- `feature/modulo-autenticacion`: Rama de despliegue actual (Render y Vercel). No la borres

## Preguntas?

Si tienes dudas, abre un issue con la etiqueta `question`.
