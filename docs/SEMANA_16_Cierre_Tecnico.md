# Semana 16 · Cierre técnico del proyecto integrador

## Propósito

Este cierre reúne la evidencia de que CourseHub API se puede comprender,
configurar, ejecutar, probar y evaluar. Resume las decisiones implementadas y
declara sus límites sin presentar como terminadas tareas que aún no existen.

## Alcance obligatorio y evidencia

| Criterio | Evidencia en el repositorio |
|---|---|
| Instrucciones de instalación, configuración, ejecución y pruebas | [README.md](../README.md), [.env.example](../.env.example), [.env.test.example](../.env.test.example) y [.env.production.example](../.env.production.example) |
| API documentada, protegida y errores consistentes | OpenAPI en `/docs` y `/docs-json` fuera de producción; autenticación JWT y roles en `src/auth/`; filtro global en `src/common/filters/all-exceptions.filter.ts` |
| Pruebas y automatización | `test/`; workflow `.github/workflows/quality.yml` ejecuta typecheck, lint, unitarias, e2e y build |
| Ejecución reproducible | `Dockerfile`, `docker-compose.yml`, `docker-compose.test.yml` y `docker-compose.prod.yml` |
| Flujo principal demostrado | `test/demo.e2e-spec.ts`, `test/collection/CourseHub-v1.postman_collection.json` y `DEMOSTRACION-SEMANA-5.txt` |
| Extensión tecnológica demostrada | WebSocket `/events`, `test/websocket.e2e-spec.ts` y evidencia de Semana 15 |
| Defensa de decisiones y límites | Secciones siguientes de este documento |

## Puesta en marcha y reproducción

### Desarrollo

Requiere Node.js y Docker Compose. Desde la raíz:

```bash
npm ci
docker compose up -d
cp .env.example .env
# Verifica que DATABASE_HOST=localhost y DATABASE_PORT=5434 en .env.
npm run start:dev
```

La API escucha en `http://localhost:3000`; salud en `/health` y documentación
interactiva en `/docs`. En `development`, TypeORM sincroniza las entidades al
iniciar.

### Pruebas de integración y e2e

Usa una base separada de la de desarrollo:

```bash
cp .env.test.example .env.test
docker compose -f docker-compose.test.yml up -d --wait
npm run test:e2e -- --runInBand
docker compose -f docker-compose.test.yml down
```

La configuración de pruebas carga `.env.test` y la fixture usa tablas con
prefijos propios. No apunta a la base de desarrollo.

### Imagen / entorno de práctica

```bash
cp .env.production.example .env.production
# Cambia las credenciales de ejemplo por valores fuertes y locales.
npm run docker:prod:up
curl http://localhost:3000/health
npm run docker:prod:down
```

Compose lee `.env.production` tanto para interpolar las variables de la base
como para pasarlas al contenedor. No se debe publicar ese archivo.

**Límite operativo conocido:** la aplicación desactiva `synchronize` en
producción y todavía no incluye migraciones. El comando de Compose no crea el
esquema de una base vacía; antes de un despliegue real se debe aplicar una
migración revisada. La configuración actual es una práctica de empaquetado,
no una estrategia completa de migración de datos.

## Flujo y extensión demostrados

El flujo del dominio es crear cursos y estudiantes, matricular un estudiante
activo, consultar la relación y cancelar la matrícula. Las restricciones de
PostgreSQL respaldan la unicidad del correo, la unicidad de la pareja
estudiante-curso y la integridad referencial.

La API REST usa `/v1`. Registro y login son públicos; el resto de escrituras
requieren JWT y los roles correspondientes. `PATCH /v1/courses/:id` además
comprueba la propiedad del curso para docentes. La búsqueda y paginación se
validan con DTO; las consultas SQL usan parámetros enlazados.

La extensión de tiempo real utiliza Socket.IO en `/events`. Un cliente emite
`enrollments.watch` con `{ "courseId": 1 }` para recibir eventos de ese curso o
con `{}` para recibir todos. Crear una matrícula válida por REST produce
`enrollment.created`. El gateway envía el evento a la unión de las salas general
y de curso; Socket.IO evita duplicar la entrega a un cliente que pertenece a
ambas. Cada nueva suscripción reemplaza la sala anterior del cliente.

## Decisiones que se pueden defender

### Arquitectura

La actualización de cursos separa HTTP de la regla de propiedad:
`CoursesController` delega a `UpdateCourseUseCase`, que usa el puerto
`CourseRepository`; el adaptador `TypeOrmCourseRepository` conecta esa regla con
PostgreSQL. Esto permite probar la regla sin iniciar HTTP ni la base de datos.
El resto del dominio usa servicios NestJS, evitando introducir una capa
abstracta donde no hace falta.

### Seguridad

- El registro público siempre asigna el rol `student`; no permite autoasignar
  privilegios.
- JWT identifica al usuario y el rol se consulta desde la base en cada petición.
- DTOs, `ValidationPipe`, `whitelist` y `forbidNonWhitelisted` rechazan entradas
  inválidas o campos no declarados.
- El límite de contraseña valida bytes UTF-8, no solo caracteres, para que
  bcrypt no compare contraseñas distintas como el mismo prefijo truncado.
- Se limitan los intentos de login; las contraseñas se almacenan con bcrypt.
- CORS restringe orígenes de navegador, pero no sustituye la autorización.
- El filtro global no expone trazas ni errores internos en respuestas `500`.
- La imagen Docker ejecuta como usuario no root; secretos se configuran fuera
  del repositorio.

### Calidad

Las unitarias verifican reglas aisladas; las e2e ejercitan HTTP y PostgreSQL; la
prueba de contrato compara OpenAPI con rutas reales; la prueba WebSocket conecta
un cliente Socket.IO real. CI ejecuta typecheck, lint, las suites y compilación.

### Operación

La configuración valida variables al arranque; `/health` sirve para verificar
disponibilidad; logs HTTP incluyen `requestId`, estado y duración sin guardar
tokens, contraseñas ni cuerpos. La carga básica es una comprobación local
controlada, no una certificación de capacidad.

## Verificación reproducible

Comandos de calidad disponibles:

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run build
```

La integración/e2e requiere PostgreSQL de pruebas iniciado según la sección
anterior. El workflow de GitHub Actions provisiona PostgreSQL efímero y ejecuta
la secuencia completa en `push` y `pull_request`.

Verificación local realizada para este cierre:

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | Correcto |
| `npm run lint` | Correcto |
| `npm test -- --runInBand` | 6 suites y 20 pruebas aprobadas |
| `npm run test:e2e -- --runInBand` | 8 suites y 68 pruebas aprobadas, incluida la entrega única del evento WebSocket y rechazo de IDs inválidos |
| `npm run build` | Correcto |
| Configuración de Compose de producción con `.env.production.example` | Válida |

## Límites y mejora futura priorizada

1. **Prioridad alta — migraciones de esquema:** añadir y probar una migración
   inicial, habilitar su ejecución controlada en despliegues y documentar el
   respaldo/recuperación. Hoy una base nueva de producción no queda inicializada
   automáticamente.
2. **Prioridad media — política de datos de lectura:** revisar si las rutas
   públicas de estudiantes y matrículas deben exponer correo y otros datos
   personales; aplicar autenticación y DTOs de respuesta mínimos si el caso de
   uso lo requiere.
3. **Prioridad media — robustecer eventos:** autenticar suscripciones si el
   contenido no debe ser público y añadir pruebas de aislamiento entre cursos,
   reconexión y manejo de errores de clientes.
4. **Prioridad futura — operación:** agregar métricas y pruebas de carga
   representativas antes de afirmar objetivos de rendimiento o disponibilidad.

## Checklist de cierre

- [x] Instalación, configuración, ejecución y pruebas explicadas.
- [x] API versionada y contrato OpenAPI comprobable.
- [x] Validación, autenticación/autorización y formato uniforme de errores.
- [x] Pruebas unitarias, e2e/contrato y workflow automatizado.
- [x] Imagen Docker y procedimientos reproducibles de práctica.
- [x] Flujo principal y WebSocket con pruebas asociadas.
- [x] Decisiones de arquitectura, seguridad, calidad y operación resumidas.
- [x] Límites y mejora futura priorizada de forma explícita.
