# Semana 15 · Producción y extensión tecnológica

## Repositorio

- **Repositorio**: https://github.com/Marjos23/Aplicaciones_de_servicios_web.git
- **Rama**: `main`
- **Commit de implementación**: `09d6476` — *Agrega Docker, carga básica y extensión WebSocket de la semana 15*
- **Fecha de evidencia**: 2026-11-30

## Objetivo cumplido

Se implementó lo solicitado para la Semana 15 del proyecto CourseHub API:

1. Imagen Docker multietapa para ejecutar la API de forma reproducible.
2. Configuración externa por variables de entorno, con plantilla sin secretos reales.
3. Guía reproducible de ejecución con Docker Compose.
4. Script de carga básica controlada con métricas observables.
5. Extensión mínima con WebSocket, documentada y con prueba/evidencia de funcionamiento.

## 1. Docker y preparación de producción

### Archivos agregados

| Archivo | Propósito |
|---|---|
| `Dockerfile` | Imagen multietapa: compila en `build` y ejecuta en `runtime` con `node:22-alpine`. |
| `.dockerignore` | Excluye `node_modules`, `dist`, `.env*`, pruebas, docs y artefactos locales. |
| `.env.production.example` | Plantilla de variables sin secretos reales. |
| `docker-compose.prod.yml` | Orquesta `postgres` + `api`, con healthchecks y variables externas. |

### Decisiones de Docker

- **Multietapa**: la etapa `build` instala dependencias completas y ejecuta `npm run build`; la etapa `runtime` copia solo `dist/` y dependencias de producción.
- **Seguridad básica**: la imagen final ejecuta como usuario no root (`app`).
- **Configuración externa**: los secretos no se escriben en el Dockerfile ni en el repositorio; se inyectan por `.env.production` / entorno.
- **Reproducibilidad**: cualquier persona puede construir la imagen con `docker build -t coursehub-api:week15 .` y levantar el entorno con `npm run docker:prod:up`.

### Comandos de ejecución

```bash
cp .env.production.example .env.production
# Editar .env.production con valores reales del entorno autorizado.

npm run docker:prod:up
curl http://localhost:3000/health
```

El script compila y construye la imagen. Compose lee `.env.production` para
interpolar variables y configurar el contenedor. En producción `synchronize`
está desactivado; la base debe tener el esquema aplicado mediante migraciones
revisadas, que todavía no están incluidas en este repositorio.

### Evidencia real de Docker build

![Docker build multietapa](evidencia-semana-15/07-docker-build.png)

![Imagen Docker generada](evidencia-semana-15/08-docker-image.png)

## 2. Configuración y endpoint de salud

Se agregó `GET /health` para comprobar disponibilidad del servicio y para el healthcheck del contenedor.

Respuesta esperada:

```json
{
  "status": "ok",
  "service": "coursehub-api",
  "timestamp": "2026-11-30T00:00:00.000Z"
}
```

También se actualizó la configuración CORS para reutilizar la lista de orígenes en HTTP y WebSocket, evitando duplicar parsing de `CORS_ORIGINS`.

## 3. Carga básica

Se agregó `scripts/basic-load.mjs` y el script npm `npm run load:basic`.

### Hipótesis

> La ruta `/health` responde sin errores con una carga pequeña y controlada en entorno local/autorizado.

### Qué mide

- `ok`: respuestas HTTP exitosas.
- `failed`: respuestas no exitosas o errores de conexión.
- `avgMs`: latencia promedio.
- `p95Ms`: percentil 95 de latencia.
- `maxMs`: latencia máxima.
- `reportFile`: archivo JSON generado en `reports/`.

### Ejecución

```bash
npm run start:dev
npm run load:basic

# Ejemplo con ruta protegida equivalente:
LOAD_PATH=/v1/courses LOAD_TOKEN=<jwt> npm run load:basic
```

### Limitaciones declaradas

- No certifica escalabilidad.
- Debe ejecutarse solo en entorno local o autorizado.
- Para comparar rutas protegidas y públicas, las condiciones deben ser equivalentes.

## 4. Extensión mínima: WebSocket

Se eligió **WebSocket** como única extensión mínima porque aporta un caso visible de tiempo real sin reemplazar la API REST ni alterar el contrato existente.

### Alcance

- Namespace: `/events`
- Evento emitido: `enrollment.created`
- Suscripción: `enrollments.watch` con `{ "courseId": number }` para un curso o `{}` para todos; una nueva suscripción reemplaza la anterior.
- Disparo: se emite después de crear una matrícula válida por `POST /v1/enrollments`.

### Payload del evento

```json
{
  "enrollmentId": 1,
  "studentId": 3,
  "courseId": 5,
  "createdAt": "2026-11-30T00:00:00.000Z"
}
```

### Evidencia real de prueba WebSocket

La prueba e2e levanta la app, conecta un cliente Socket.IO, envía `enrollments.watch`, crea una matrícula por REST y verifica la recepción del evento `enrollment.created`.

![Prueba WebSocket e2e](evidencia-semana-15/06-websocket.png)

## 5. Pruebas y verificación

Se ejecutaron verificaciones reales sobre el código implementado.

### Typecheck

![Typecheck](evidencia-semana-15/01-typecheck.png)

### Lint

![Lint](evidencia-semana-15/02-lint.png)

### Pruebas unitarias

![Pruebas unitarias](evidencia-semana-15/03-unit.png)

### Pruebas e2e e integración

![Pruebas e2e e integración](evidencia-semana-15/04-e2e.png)

### Build

![Build](evidencia-semana-15/05-build.png)

## 6. Resumen de cambios técnicos

- `src/app.controller.ts`, `src/app.service.ts`: endpoint `/health`.
- `src/common/config/cors.config.ts`: parser compartido de orígenes CORS.
- `src/common/interceptors/timing.interceptor.ts`: ignora contextos no HTTP para no romper WebSocket.
- `src/enrollments/*`: gateway, evento y emisión al crear matrícula.
- `scripts/basic-load.mjs`: carga básica controlada.
- `Dockerfile`, `.dockerignore`, `.env.production.example`, `docker-compose.prod.yml`: empaquetado y ejecución reproducible.
- `test/websocket.e2e-spec.ts`: prueba real de la extensión.
- `README.md`: documentación de Semana 15.

## 7. Conclusión

La Semana 15 quedó implementada con empaquetado Docker reproducible, configuración externa documentada sin secretos, carga básica controlada con reporte observable y una extensión WebSocket mínima probada. La evidencia incluida corresponde a ejecuciones reales realizadas sobre el repositorio.
