import request from 'supertest';
import { closeE2eFixture, createE2eFixture, E2eFixture } from './e2e-fixture';

describe('Semana 14 · contrato OpenAPI y versión (e2e)', () => {
  let fixture: E2eFixture;

  beforeAll(async () => {
    fixture = await createE2eFixture('contract_');
  });

  afterAll(async () => {
    await closeE2eFixture(fixture);
  });

  it('publica OpenAPI con las rutas versionadas y el esquema Bearer', async () => {
    const response = await request(fixture.app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const document = response.body;

    expect(document.info).toMatchObject({
      title: 'CourseHub API',
      version: '1.0',
    });
    expect(document.components.securitySchemes.bearer).toMatchObject({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/v1/auth/register',
        '/v1/auth/login',
        '/v1/auth/me',
        '/v1/courses',
        '/v1/students',
        '/v1/enrollments',
        '/health',
      ]),
    );
    expect(document.paths).not.toHaveProperty('/courses');
  });

  it('documenta DTOs, respuestas y errores de una ruta protegida', async () => {
    const response = await request(fixture.app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const document = response.body;
    const create = document.paths['/v1/courses'].post;
    const findAll = document.paths['/v1/courses'].get;

    expect(create.security).toEqual([{ bearer: [] }]);
    expect(create.responses).toHaveProperty('201');
    expect(create.responses).toHaveProperty('400');
    expect(create.responses).toHaveProperty('401');
    expect(create.responses).toHaveProperty('403');
    expect(document.components.schemas).toHaveProperty('CreateCourseDto');
    expect(document.components.schemas).toHaveProperty('ErrorResponseDto');
    expect(create.requestBody.content['application/json'].schema.$ref).toContain(
      'CreateCourseDto',
    );
    expect(findAll.security).toBeUndefined();
    expect(
      findAll.responses['200'].content['application/json'].schema.$ref,
    ).toContain('PaginatedCoursesResponseDto');
  });

  it('sirve la interfaz y las rutas documentadas coinciden con las reales', async () => {
    await request(fixture.app.getHttpServer()).get('/docs/').expect(200);
    await request(fixture.app.getHttpServer()).get('/v1/courses').expect(200);
    await request(fixture.app.getHttpServer()).get('/courses').expect(404);
  });
});
