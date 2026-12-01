# CourseHub API

API de una institución que conserva cursos, estudiantes y sus matrículas.
Los tres módulos trabajan contra la misma base de datos PostgreSQL: una
matrícula es una fila que relaciona un estudiante con un curso, no un par de
números guardado en un arreglo.

```
Course 1 ──── * Enrollment * ──── 1 Student
```

## Requisitos

- Node.js 20 o superior (probado en Node 26).
- PostgreSQL en ejecución. La forma más rápida es el contenedor incluido:

```bash
docker compose up -d
```

Esto levanta PostgreSQL 17 en el puerto **5434** de tu máquina, con base
`coursehub-api`, usuario `postgres` y contraseña `postgres`. Si prefieres una
instalación local, crea la base a mano y ajusta `DATABASE_*` en tu `.env`.

## Configuración

Copia el archivo de ejemplo y edita los valores si tu entorno difiere:

```bash
cp .env.example .env
```

`.env` está en `.gitignore` y nunca debe publicarse. `.env.example` documenta
las claves sin valores reales.

| Variable            | Para qué sirve                                                                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`          | Ambiente: `development`, `test` o `production`. Por defecto `development`. Fuera de `development`, TypeORM deja de sincronizar el esquema.      |
| `PORT`              | Puerto de la API. Por defecto `3000`.                                                                                                           |
| `DATABASE_HOST`     | Host de PostgreSQL. Obligatoria.                                                                                                                |
| `DATABASE_PORT`     | Puerto de PostgreSQL. Por defecto `5432`. El contenedor lo publica en `5434`.                                                                   |
| `DATABASE_NAME`     | Nombre de la base. Obligatoria.                                                                                                                 |
| `DATABASE_USER`     | Usuario de PostgreSQL. Obligatoria.                                                                                                             |
| `DATABASE_PASSWORD` | Contraseña de PostgreSQL. Obligatoria (se admite vacía solo si el servidor la acepta).                                                          |
| `DATABASE_LOGGING`  | Con `true` imprime las consultas SQL en la terminal. Por defecto `false`. Útil para aprender; déjalo en `false` fuera del desarrollo.           |
| `JWT_SECRET`        | Secreto con el que se firman los tokens. Obligatorio, mínimo 32 caracteres. Nunca se publica: solo vive en `.env` o en el entorno del servidor. |
| `JWT_EXPIRES_IN`    | Vigencia del token, por defecto `15m`.                                                                                                          |
| `CORS_ORIGINS`      | Orígenes web autorizados, separados por comas. Por defecto `http://localhost:5173`. En producción se declaran explícitamente.                   |

`ConfigModule` valida estas variables con un esquema de **Joi** _antes_ de
intentar conectar a PostgreSQL. Una variable ausente, un puerto no numérico o
un `NODE_ENV` desconocido detienen el arranque con un error que nombra la
variable culpable, en lugar de fallar de forma confusa más adelante.

## Puesta en marcha

```bash
npm install
npm run start:dev
```

La aplicación abre en `http://localhost:3000`.

## Esquema

Las tablas las crea TypeORM al arrancar, a partir de las entidades:

| Tabla         | Contenido                                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------- |
| `courses`     | `id`, `title`, `level`, `created_by_user_id` (propietario; `NULL` en cursos creados antes de la semana 10). |
| `students`    | `id`, `name`, `email`, `age`, `career`, `semester`, `isActive`.                                             |
| `enrollments` | `id`, `student_id`, `course_id`.                                                                            |
| `users`       | `id`, `email`, `passwordHash`, `role` (`admin`, `teacher` o `student`).                                     |

Dos restricciones las protege PostgreSQL, no solo el código:

- `students.email` es único. La API responde `409` y PostgreSQL rechaza el
  `INSERT` con el código `23505` si el servicio no llegara a comprobarlo.
- `(student_id, course_id)` es único en `enrollments`, de modo que la misma
  pareja no puede repetirse.

Ambas relaciones usan `ON DELETE RESTRICT`: no se puede borrar un estudiante o
un curso que todavía tenga matrículas. Cancelar la matrícula es una decisión
explícita (`DELETE /v1/enrollments/:id`), nunca una consecuencia de borrar el
recurso.

`synchronize` se activa solo cuando `NODE_ENV=development`. Ajusta el esquema
a las entidades y es una comodidad de desarrollo local. En `production` queda
en `false`: el esquema debe cambiar mediante migraciones revisadas. La
decisión la toma el ambiente, no un valor escrito en TypeScript.

## Endpoints

Todas las rutas de recursos usan versionado por URI con el prefijo `/v1`. `/` y
`/welcome` son rutas utilitarias sin versión. La documentación interactiva está
en `/docs` y el documento OpenAPI JSON en `/docs-json` cuando `NODE_ENV` no es
`production`.

### Autenticación y autorización

| Método | Ruta             | Acceso                                | Respuesta                                                |
| ------ | ---------------- | ------------------------------------- | -------------------------------------------------------- |
| `POST` | `/v1/auth/register` | Público                               | Crea una cuenta con rol `student` por defecto.           |
| `POST` | `/v1/auth/login`    | Público, máximo 5 intentos por minuto | Devuelve `accessToken` y los datos mínimos del usuario.  |
| `GET`  | `/v1/auth/me`       | JWT                                   | Devuelve `id`, `email` y `role` del usuario autenticado. |

El token se envía como `Authorization: Bearer <token>`. Un token ausente,
alterado o vencido produce `401`; una identidad válida sin el rol o la
propiedad necesarios produce `403`. `JwtAuthGuard` corre primero y deja
`req.user`; `RolesGuard` lee después la política declarada con `@Roles()`.

Los roles se asignan de forma controlada en la base local; el registro público
nunca puede crear un administrador:

```bash
docker compose exec -T postgres psql -U postgres -d coursehub-api \
  -c "UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';"
docker compose exec -T postgres psql -U postgres -d coursehub-api \
  -c "UPDATE users SET role = 'teacher' WHERE email = 'teacher@example.com';"
```

El rol se consulta en la base en cada petición, por lo que un cambio de rol
surte efecto sin esperar a que venza el token.

### Cursos

| Método   | Ruta                             | Respuesta                                                                     |
| -------- | -------------------------------- | ----------------------------------------------------------------------------- |
| `GET`    | `/v1/courses`                       | Lista paginada. Filtro `?level=`, `?page=`, `?limit=`, `?sortBy=`, `?order=`. |
| `GET`    | `/v1/courses/:id`                   | `404` si no existe.                                                           |
| `POST`   | `/v1/courses`                       | Crea uno. `level` debe ser `beginner`, `intermediate` o `advanced`.           |
| `PATCH`  | `/v1/courses/:id`                   | Modifica solo los campos enviados.                                            |
| `DELETE` | `/v1/courses/:id`                   | `204`. `409` si tiene matrículas.                                             |
| `GET`    | `/v1/courses/:courseId/enrollments` | Matrículas del curso con su estudiante.                                       |

`POST` y `PATCH /v1/courses` requieren JWT y rol `admin` o `teacher`. En `PATCH`
un `teacher` solo puede modificar los cursos cuyo `createdByUserId` es su
`id`; un docente ajeno recibe `403`. `DELETE /v1/courses/:id` es exclusivo de
`admin`. Las lecturas siguen siendo públicas.

### Estudiantes

| Método   | Ruta                               | Respuesta                                                                |
| -------- | ---------------------------------- | ------------------------------------------------------------------------ |
| `GET`    | `/v1/students`                        | Lista todos. Filtros combinables `?career=`, `?semester=`, `?isActive=`. |
| `GET`    | `/v1/students/:id`                    | `404` si no existe.                                                      |
| `POST`   | `/v1/students`                        | Crea uno. `isActive` es opcional y por defecto `true`.                   |
| `PATCH`  | `/v1/students/:id`                    | Modifica solo los campos enviados.                                       |
| `PATCH`  | `/v1/students/:id/status`             | Activa o desactiva: `{ "isActive": false }`.                             |
| `DELETE` | `/v1/students/:id`                    | `204`. `409` si está inactivo o tiene matrículas.                        |
| `GET`    | `/v1/students/:studentId/enrollments` | Matrículas del estudiante con su curso.                                  |

Todas las escrituras de estudiantes requieren JWT y rol `admin` o `teacher`.

### Matrículas

| Método   | Ruta               | Respuesta                                          |
| -------- | ------------------ | -------------------------------------------------- |
| `POST`   | `/v1/enrollments`     | Crea con `{ "studentId": 1, "courseId": 1 }`.      |
| `GET`    | `/v1/enrollments`     | Lista paginada con búsqueda. Ver parámetros abajo. |
| `DELETE` | `/v1/enrollments/:id` | Cancela. `204`, o `404` si no existe.              |

Las consultas de matrículas devuelven el estudiante y el curso relacionados,
porque una lista de identificadores sin contexto no es útil. Crear y cancelar
matrículas requiere JWT y rol `admin` o `teacher`.

### Consultas de la Semana 6

`GET /v1/courses` y `GET /v1/enrollments` devuelven una forma estable con los
elementos de la página y sus metadatos, nunca la colección entera:

```json
{
  "items": [{ "id": 1, "title": "NestJS avanzado", "level": "beginner" }],
  "meta": { "total": 8, "page": 1, "limit": 3, "totalPages": 3 }
}
```

| Endpoint       | Parámetro                                    | Para qué sirve                                                                                    |
| -------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `/v1/courses`     | `level`                                      | Filtra por nivel exacto.                                                                          |
| `/v1/courses`     | `page`, `limit`                              | Seleccionan la ventana. `limit` máximo `50`.                                                      |
| `/v1/courses`     | `sortBy=id\|title\|level`, `order=ASC\|DESC` | Orden estable de la página.                                                                       |
| `/v1/enrollments` | `search`                                     | Búsqueda parcial por nombre de estudiante o título de curso (`ILIKE`, sin distinguir mayúsculas). |
| `/v1/enrollments` | `studentId`, `courseId`                      | Filtros exactos, combinables entre sí y con `search`.                                             |
| `/v1/enrollments` | `activeOnly=true`                            | Solo matrículas de estudiantes activos.                                                           |
| `/v1/enrollments` | `page`, `limit`                              | Paginación. `limit` máximo `50`.                                                                  |

Reglas de seguridad y consistencia:

- `sortBy` **no** se usa como nombre de columna libre: se compara contra una
  lista cerrada (`id`, `title`, `level`) y cualquier otro valor responde `400`.
- `search` viaja como parámetro vinculado (`:search`), nunca interpolado en el
  SQL, de modo que una entrada como `' OR 1=1 --` se trata como texto.
- El orden por defecto (`enrollment.id`) hace reproducible el recorrido: dos
  páginas consecutivas no repiten ni saltan registros.
- Una búsqueda sin coincidencias responde `200` con `items: []` y `total: 0`,
  porque la colección existe aunque ninguna fila coincida.

Ejemplo:

```
GET /v1/courses?level=beginner&page=2&limit=5&sortBy=title&order=ASC
GET /v1/enrollments?search=nest&activeOnly=true&page=1&limit=5
```

### Códigos de error de la matrícula

`POST /v1/enrollments` comprueba las reglas en este orden, para poder explicar el
motivo exacto del fallo:

| Situación                            | Código |
| ------------------------------------ | ------ |
| El estudiante no existe              | `404`  |
| El curso no existe                   | `404`  |
| El estudiante está inactivo          | `400`  |
| La pareja estudiante-curso ya existe | `409`  |

Un `:id` que no sea un entero positivo produce `400`, no un error de base de
datos.

## Defensa en profundidad (Semana 10)

| Capa      | Control                                  | Qué cubre                                                     |
| --------- | ---------------------------------------- | ------------------------------------------------------------- |
| Identidad | JWT firmado con `JWT_SECRET`             | `401` si falta, está alterado o venció.                       |
| Acción    | `RolesGuard` + comprobación de propiedad | `403` si el rol o la propiedad no bastan.                     |
| Entrada   | DTO y `ValidationPipe`                   | `400` ante campos inválidos o desconocidos.                   |
| Navegador | CORS con `CORS_ORIGINS`                  | Solo esos orígenes pueden leer respuestas desde el navegador. |
| Abuso     | `@Throttle` en `POST /v1/auth/login`        | `429` tras 5 intentos por minuto.                             |
| Tránsito  | HTTPS/TLS en producción                  | Evita interceptar el token Bearer en la red.                  |

CORS **no** es autorización: Postman, un script o un servidor externo no
están sujetos a CORS, por lo que las rutas siguen exigiendo JWT y controles en
el servidor. La respuesta `429` no revela si el correo o la contraseña eran
correctos.

**Producción:** la API debe servirse detrás de HTTPS/TLS (terminación en un
proxy, balanceador o plataforma de despliegue). Los secretos —`JWT_SECRET` y
las credenciales de base de datos— viven solo en el entorno del servidor;
nunca en el repositorio, el token ni los logs.

### Los cinco casos de la autorización

Sobre una misma ruta, por ejemplo `PATCH /v1/courses/:id` de un curso creado por
el docente:

| Identidad              | Resultado | Motivo                                          |
| ---------------------- | --------- | ----------------------------------------------- |
| Sin token              | `401`     | No hay identidad válida.                        |
| Estudiante autenticado | `403`     | Su rol no está en `@Roles(admin, teacher)`.     |
| Docente ajeno          | `403`     | El curso pertenece a otro usuario.              |
| Docente propietario    | `200`     | Rol válido y `createdByUserId` coincide.        |
| Administrador          | `200`     | El rol `admin` puede gestionar cualquier curso. |

Para repetir la demostración con `curl`, guarda primero los tokens de cada
cuenta y también el `id` de un curso creado por la docente:

```bash
token() {
  curl -s -X POST http://localhost:3000/v1/auth/login \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"$2\"}" |
    node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).accessToken"
}
ADMIN=$(token admin@example.com 'Password123!')
TEACHER=$(token teacher@example.com 'Password123!')
OTHER=$(token other@example.com 'Password123!')
STUDENT=$(token student@example.com 'Password123!')

curl -i -X PATCH http://localhost:3000/v1/courses/1 \
  -H 'Content-Type: application/json' -H "Authorization: Bearer $STUDENT" \
  -d '{"title":"Sin permiso"}'
```

Repite la última petición con `$OTHER`, `$TEACHER` y `$ADMIN`. Para
`DELETE /v1/courses/:id` usa `$ADMIN`: cualquier otro token válido recibe `403`.

## Arquitectura y componentes transversales (Semana 11)

Cada componente transversal se registra una sola vez en `AppModule` y actúa en
su etapa, sin repetir código en los controladores:

| Componente                        | Momento                    | Responsabilidad                                                                                                                   |
| --------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `RequestLoggerMiddleware`         | Antes del controlador      | Asigna `X-Request-Id` y registra método, ruta, estado y duración. Nunca registra `Authorization`, tokens, contraseñas ni cuerpos. |
| `JwtAuthGuard` / `RolesGuard`     | Antes del controlador      | Deciden si la petición continúa.                                                                                                  |
| `ValidationPipe` / `ParseIntPipe` | Antes del método           | Validan el cuerpo y convierten el `:id`.                                                                                          |
| `TimingInterceptor`               | Antes y después del método | Mide la duración, añade `X-Response-Time` y la registra sin tocar la regla de negocio.                                            |
| `AllExceptionsFilter`             | Ante una excepción         | Traduce cualquier error a una respuesta HTTP uniforme.                                                                            |

```json
{
  "statusCode": 404,
  "message": "Course with id 999999 not found",
  "path": "/courses/999999",
  "timestamp": "2026-11-24T02:00:00.000Z",
  "requestId": "7b0e1c22-7e0a-4b2a-8e5c-2f9d6a1b4c3f"
}
```

Un error inesperado responde `500` con `message: "Internal server error"`: la
traza, la consulta SQL y las variables de entorno quedan solo en los registros
internos controlados, nunca en la respuesta pública.

`PATCH /v1/courses/:id` quedó separado en capas:

```
CoursesController (HTTP)
  → UpdateCourseUseCase (regla de negocio y propiedad)
  → CourseRepository (puerto: findById y save)
  → TypeOrmCourseRepository (adaptador)
  → PostgreSQL
```

El controlador conoce rutas y DTOs; el caso de uso no importa HTTP ni TypeORM y
decide si el actor puede modificar el curso; el puerto pide solo los dos
métodos que la regla necesita; el adaptador traduce ese contrato a TypeORM.
Cambiar la regla «solo el propietario edita» toca el caso de uso; cambiar de ORM
toca el adaptador. La autorización de propiedad vive con la regla, no en el
controlador.

La demostración de la Etapa 3 muestra cuatro peticiones con `curl -i`:

```bash
curl -i http://localhost:3000/v1/courses                         # 200, correcta
curl -i http://localhost:3000/v1/courses/abc                     # 400, id inválido
curl -i http://localhost:3000/v1/courses/999999                  # 404, inexistente
curl -i -X PATCH http://localhost:3000/v1/courses/1 \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $STUDENT" -d '{"title":"Sin permiso"}'  # 403
```

En cada respuesta se ven `X-Request-Id`, `X-Response-Time` y el mismo formato
de error. En el código: HTTP en `src/courses/courses.controller.ts`, la regla en
`src/courses/use-cases/update-course.use-case.ts` y la persistencia en
`src/courses/adapters/typeorm-course.repository.ts`.

## Pruebas

Una vez levantada la base de desarrollo, prepara la base exclusiva de pruebas:

```bash
cp .env.test.example .env.test
docker compose -f docker-compose.test.yml up -d --wait
```

El contenedor `coursehub_test_db` publica PostgreSQL 17 en el puerto **5435**
con la base `coursehub-api-test`. Sus datos viven en `tmpfs`: desaparecen al
detener el contenedor. `test/load-env.ts` carga `.env.test` antes que `.env`,
así que las credenciales de desarrollo nunca se usan en e2e; si no hay
`NODE_ENV=test`, la suite falla antes de conectar. Para destruir la base:

```bash
docker compose -f docker-compose.test.yml down -v
```

Comandos de verificación:

```bash
npm test                 # pruebas unitarias, sin base de datos
npm run typecheck        # TypeScript sin emitir archivos
npm run lint             # análisis estático con oxlint
npm run test:e2e         # pruebas de extremo a extremo contra PostgreSQL
npm run test:cov         # cobertura de las pruebas unitarias
npm run test:collection  # colección Postman contra la API local (Semana 14)
npm run build            # compilación de la aplicación
```

Las pruebas e2e **no usan repositorios simulados**: hablan con la aplicación
completa por HTTP y con PostgreSQL de verdad, para comprobar que las claves
foráneas y los índices únicos funcionan realmente.

Cada suite usa tablas con prefijo propio (`demo_`, `http_`, `query_`, `authz_`,
`arch_`, `semana13_`, `contract_`) y las elimina al terminar.
 La suite de la Semana 13, además, borra
y vuelve a sincronizar sus tablas antes de empezar: una ejecución fallida no
deja datos que alteren la siguiente.

### Los siete casos de la demostración

`test/demo.e2e-spec.ts` cubre la secuencia pedida en el enunciado:

1. Crea un curso y un estudiante activo.
2. Crea una matrícula válida y verifica sus dos relaciones.
3. Destruye y recrea la conexión: la matrícula sigue ahí.
4. Repetir la pareja devuelve `409`.
5. Matricular un estudiante inactivo devuelve `400`.
6. Filtra por estudiante, por curso y por ambos a la vez.
7. Cancela la matrícula y comprueba que ya no se encuentra.

Los casos 4 y 5 también atacan la base de datos por su cuenta, para
comprobar que el índice único y la clave foránea respaldan al servicio.

### Filtros, paginación y búsqueda (Semana 6)

`test/queries.e2e-spec.ts` comprueba por HTTP el contrato de la Semana 6:

- paginación con `items`/`meta`, `totalPages` y recorrido de dos páginas sin
  repetir registros;
- filtro por `level`, orden `ASC`/`DESC` y los cuatro parámetros inválidos
  (`page=0`, `limit=200`, `sortBy` no permitido, `order` distinto de `ASC`/`DESC`)
  respondiendo `400`;
- búsqueda `ILIKE` parcial sobre estudiante y curso, combinada con filtros y
  paginación, con `200` y lista vacía cuando no hay coincidencias;
- un intento de inyección SQL (`' OR 1=1 --`) tratado como texto.

### Autorización y seguridad (Semana 10)

`test/authorization.e2e-spec.ts` comprueba por HTTP: `/v1/auth/me` con token
válido, ausente y alterado; el rol por defecto `student`; la matriz de cinco
casos sobre `PATCH /v1/courses/:id`; `DELETE` exclusivo de `admin`; que el
propietario no se toma del cuerpo; `429` en el sexto intento de login; y que
solo el origen CORS documentado recibe la cabecera de respuesta.

### Arquitectura y transversales (Semana 11)

`test/update-course.use-case.spec.ts` prueba la regla de propiedad con un
repositorio falso, sin HTTP ni PostgreSQL. `test/observability.e2e-spec.ts`
comprueba por HTTP los cuatro casos de la demostración, la forma uniforme de los
errores, la ausencia de trazas o secretos en la respuesta y que los registros no
contienen credenciales ni cuerpos.

### Proyecto integrador: pruebas unitarias (Semana 12)

`npm test` ejecuta 4 suites y 16 pruebas sin PostgreSQL ni peticiones de red:

- `test/update-course.use-case.spec.ts`: inyecta `COURSE_REPOSITORY` simulado con
  `Test.createTestingModule`; cubre éxito, administrador, inexistente, otro
  docente y estudiante, y comprueba que no se guarda cuando falla la regla.
- `test/courses.controller.spec.ts`: usa mocks de los tres colaboradores con
  guards sobreescritos; verifica que `PATCH` delega id, DTO e identidad, que el
  error del caso de uso se propaga y que `GET /v1/courses/:id/enrollments` recibe el
  id transformado.
- `test/enrollments.service.spec.ts`: simula los tres repositorios de TypeORM
  para validar estudiante activo, estudiante/curso inexistentes, inactivo,
  pareja repetida y la traducción del `23505` a `409`.

Para demostrar que la expectativa detecta cambios reales, alterar temporalmente
la condición de propiedad en `src/courses/use-cases/update-course.use-case.ts` y
ejecutar:

```bash
npm test -- --runInBand -t 'niega el curso'
```

Las dos pruebas de autorización fallan porque la promesa se resuelve en lugar
de rechazar; al restaurar la condición vuelven a pasar.

### Proyecto integrador: integración y automatización (Semana 13)

`test/semana-13.e2e-spec.ts` usa `test/e2e-fixture.ts` para crear la aplicación
sobre la base de prueba con el prefijo `semana13_` y cerrarla al terminar.
Comprueba tres situaciones observables por HTTP:

- `GET /v1/courses` responde `200` y devuelve el curso sembrado solo para la suite.
- `POST /v1/courses` con token de administrador responde `201` y el curso queda en
  la tabla prefijada.
- `POST /v1/courses` sin token responde `401` y con un estudiante autenticado,
  `403`.

Para comprobar que no dependen de un orden ni de ejecuciones anteriores, corre
la suite dos veces seguidas:

```bash
npm run test:e2e -- --runInBand -t 'Semana 13'
npm run test:e2e -- --runInBand -t 'Semana 13'
```

La verificación completa, igual que la que hace CI en un entorno limpio, es:

```bash
npm run typecheck && npm run lint && npm test -- --runInBand && npm run test:e2e -- --runInBand && npm run build
```

`.github/workflows/quality.yml` se ejecuta en `push` y `pull_request`: instala
con `npm ci` desde `package-lock.json`, verifica tipos, analiza el código,
ejecuta las pruebas unitarias y e2e contra un servicio PostgreSQL efímero, y
compila. Cada paso tiene nombre propio, así que el informe señala qué control
falló sin leer toda la salida. La revisión de dependencias en PR se activa en
la configuración de seguridad del repositorio; hasta entonces no se presenta
como un control existente.

Para ver que una expectativa detecta cambios reales, cambia en la última prueba
de `test/semana-13.e2e-spec.ts` el `.expect(403)` por `.expect(200)`, ejecuta
esa suite y restaura el archivo:

```bash
npm run test:e2e -- --runInBand -t 'Semana 13'
```

### Proyecto integrador: contrato e integración (Semana 14)

`src/setup-app.ts` concentra la configuración de la aplicación y la usa tanto
`main.ts` como la fixture e2e, de modo que la documentación no pueda describir
una versión distinta de la que realmente se ejecuta. Activa el versionado por
URI y genera el documento OpenAPI en `/docs-json`, con Swagger UI en `/docs`
para los ambientes `development` y `test`.

La política es explícita: `/v1` es la única versión pública soportada; un
cambio incompatible debe publicarse como `/v2`, no como una variante silenciosa
de `/v1`. Las rutas `/` y `/welcome` son utilitarias y no están versionadas.
Los DTO de entrada y de respuesta están documentados, al igual que el esquema
`bearer` JWT y los errores `400`, `401`, `403`, `404`, `409` y `429` donde
aplican. El cuerpo de error siempre tiene `statusCode`, `message`, `path`,
`timestamp` y `requestId`, sin trazas ni secretos.

`test/contract.e2e-spec.ts` comprueba por HTTP que el documento anuncia las
mismas rutas `/v1` que responde la aplicación, que `/courses` sin versión ya no
existe, que una ruta protegida declara `security: bearer` y que sus respuestas
de error están documentadas.

La colección `test/collection/CourseHub-v1.postman_collection.json` recorre el
flujo principal con variables (`baseUrl`, `docsUrl`, `email`, `password` y
`token`). `email` se genera en cada ejecución y `token` se obtiene del login,
así que ningún valor real se guarda en el repositorio. El entorno
`test/collection/coursehub-local.postman_environment.json` apunta a la API
local. Con la aplicación levantada:

```bash
npm run test:collection
```

La demostración cubre registro, login, lectura pública de cursos, lectura
protegida de `/v1/auth/me`, rechazo `401` sin token y consulta del contrato
OpenAPI. Cada petición verifica estado y forma de respuesta; si el contrato y el
cliente divergen, Newman falla.

## Estructura

```
src/
├── app.module.ts              Config, TypeORM, guards, filter e interceptor
├── main.ts                    Arranque de la aplicación
├── setup-app.ts               Validación, CORS, versión v1 y OpenAPI
├── auth/                      Login con JWT, guard, roles y /v1/auth/me
├── users/                     Entidad User con rol controlado
├── common/
│   ├── dto/                   Esquemas de error y paginación para OpenAPI
│   ├── filters/               AllExceptionsFilter
│   ├── interceptors/          TimingInterceptor
│   ├── middleware/            RequestLoggerMiddleware
│   └── pipes/                 ParseIntPipe reutilizable
├── courses/
│   ├── adapters/              TypeOrmCourseRepository
│   ├── ports/                 CourseRepository
│   ├── use-cases/             UpdateCourseUseCase
│   └── entidad, DTOs, servicio y controlador
├── students/                  Entidad, DTOs, servicio y controlador
└── enrollments/               Entidad, DTOs, reglas de negocio

test/
├── contract.e2e-spec.ts       Contrato OpenAPI, /v1 y rutas reales
├── semana-13.e2e-spec.ts      Ruta pública, protegida y rechazo
├── e2e-fixture.ts             Preparación y limpieza de la aplicación
├── load-env.ts                Configuración exclusiva de prueba
├── test-data-source.ts        Conexión y prefijo de tablas por suite
└── collection/                Colección Postman y entorno local seguro
```

Los controladores se limitan a rutas, parámetros y DTOs. Las reglas viven en
los servicios o en casos de uso; los DTOs validan la entrada y las entidades
describen cómo se guarda la información. Son responsabilidades distintas y no
se mezclan.

## Semana 15 · Producción y extensión tecnológica

### Docker y ejecución reproducible

La API incluye una imagen multietapa en `Dockerfile`: la etapa `build` compila TypeScript y la etapa `runtime` usa `node:22-alpine`, instala solo dependencias de producción, ejecuta como usuario no root y expone `3000`.

Archivos relevantes:

- `Dockerfile`: build multietapa.
- `.dockerignore`: excluye `node_modules`, `dist`, `.env*`, pruebas y artefactos locales.
- `.env.production.example`: plantilla sin secretos reales.
- `docker-compose.prod.yml`: levanta PostgreSQL y API con variables externas.

Construcción y ejecución:

```bash
cp .env.production.example .env.production
# Edita .env.production con valores reales del entorno autorizado.

npm run docker:prod:up
curl http://localhost:3000/health
```

Detener entorno:

```bash
npm run docker:prod:down
```

Notas de configuración:

- Compose lee `.env.production` para resolver las variables `${DATABASE_*}` y también lo inyecta a la API; el archivo debe existir antes de ejecutar los scripts.
- `DATABASE_PASSWORD`, `JWT_SECRET` y demás secretos se inyectan por entorno; no van en el repo ni en la imagen.
- `NODE_ENV=production` desactiva sincronización de esquema y oculta `/docs`.
- En producción `synchronize` está desactivado y este repositorio todavía no incluye migraciones. Para una base vacía, prepara el esquema con migraciones revisadas antes de iniciar la API.
- `CORS_ORIGINS` debe listar solo orígenes web autorizados.
- El contenedor no depende de archivos locales montados: usa la imagen construida y variables externas.

### Carga básica

Se incluye `scripts/basic-load.mjs` para una carga pequeña y controlada en entorno local/autorizado. No certifica escalabilidad.

Hipótesis usada:

> La ruta `/health` responde sin errores con 30 solicitudes y concurrencia 5 en entorno local.

Ejecución:

```bash
npm run start:dev
npm run load:basic
# Ruta protegida (ejemplo): LOAD_PATH=/v1/courses LOAD_TOKEN=<jwt> npm run load:basic
```

La salida imprime métricas observables (`ok`, `failed`, `avgMs`, `p95Ms`, `maxMs`) y guarda un reporte JSON en `reports/`. Para rutas protegidas, comparar solo con condiciones equivalentes (misma ruta, misma carga, token válido, mismo entorno).

### Extensión mínima: WebSocket

Se eligió **WebSocket** como extensión mínima porque permite notificar en tiempo real la creación de matrículas sin reemplazar la API REST.

- Namespace: `/events`
- Evento emitido: `enrollment.created`
- Suscripción: `enrollments.watch` con `{ "courseId": number }` para un curso o `{}` para todos. Cambiar la suscripción reemplaza la sala anterior.
- Alcance deliberadamente pequeño: solo notifica creaciones exitosas de matrícula; no agrega chat, rooms complejas ni persistencia de eventos.

Prueba/evidencia:

- `test/websocket.e2e-spec.ts` levanta la app, conecta un cliente Socket.IO, crea una matrícula por REST y verifica el evento.
- Manual: conectar a `ws://localhost:3000/events`, emitir `enrollments.watch`, crear matrícula por `POST /v1/enrollments`; se recibe `enrollment.created`.

### Checklist Semana 15

- [x] Imagen Docker multietapa.
- [x] Variables/secretos externos documentados sin valores reales.
- [x] Guía reproducible de ejecución.
- [x] Script de carga básica con métricas observables.
- [x] Extensión mínima WebSocket documentada y con prueba e2e.

## Semana 16 · Cierre técnico

El resumen de entregables, las decisiones que se pueden defender, los comandos
de reproducción, los resultados comprobados y las limitaciones priorizadas
están en [docs/SEMANA_16_Cierre_Tecnico.md](docs/SEMANA_16_Cierre_Tecnico.md).
