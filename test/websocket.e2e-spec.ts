import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { io, Socket } from 'socket.io-client';
import { closeE2eFixture, createE2eFixture, E2eFixture } from './e2e-fixture';
import { createTestUser } from './auth-helper';
import { UserRole } from '../src/users/user-role.enum';

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout esperando ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

async function waitForConnect(socket: Socket): Promise<void> {
  if (socket.connected) return;
  await waitForEvent(socket, 'connect');
}

describe('Semana 15 · WebSocket enrollments (e2e)', () => {
  let fixture: E2eFixture;
  let app: INestApplication;
  let jwt: JwtService;
  let baseUrl: string;
  let adminToken: string;
  let courseId: number;
  let studentId: number;

  beforeAll(async () => {
    fixture = await createE2eFixture('ws_');
    app = fixture.app;
    jwt = app.get(JwtService);
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address();
    const port = typeof address === 'string' ? 0 : address.port;
    baseUrl = `http://127.0.0.1:${port}`;

    const admin = await createTestUser(fixture.dataSource, 'ws-admin@example.com', UserRole.ADMIN);
    adminToken = await jwt.signAsync({ sub: admin.id, email: admin.email });

    const course = await request(app.getHttpServer())
      .post('/v1/courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Curso WS', level: 'beginner' })
      .expect(201);
    courseId = course.body.id;

    const student = await request(app.getHttpServer())
      .post('/v1/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Estudiante WS', email: 'ws-student@example.com', age: 20, career: 'Software', semester: 3 })
      .expect(201);
    studentId = student.body.id;
  });

  afterAll(async () => {
    await closeE2eFixture(fixture);
  });

  it('emite enrollment.created al crear una matrícula', async () => {
    const socket = io(`${baseUrl}/events`, { transports: ['websocket'], forceNew: true });
    await waitForConnect(socket);
    const watchAck = waitForEvent<Record<string, unknown>>(socket, 'enrollments.watch');
    socket.emit('enrollments.watch', { courseId });
    await expect(watchAck).resolves.toEqual({ watching: `course:${courseId}` });

    let receivedCount = 0;
    socket.on('enrollment.created', () => {
      receivedCount += 1;
    });
    const received = waitForEvent<Record<string, unknown>>(
      socket,
      'enrollment.created',
    );

    await request(app.getHttpServer())
      .post('/v1/enrollments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId, courseId })
      .expect(201);

    await expect(received).resolves.toEqual(
      expect.objectContaining({
        enrollmentId: expect.any(Number),
        studentId,
        courseId,
        createdAt: expect.any(String),
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(receivedCount).toBe(1);

    socket.close();
  }, 15000);

  it('rechaza un courseId inválido en vez de suscribir a todos los cursos', async () => {
    const socket = io(`${baseUrl}/events`, {
      transports: ['websocket'],
      forceNew: true,
    });
    await waitForConnect(socket);

    const acknowledgement = waitForEvent<Record<string, unknown>>(
      socket,
      'enrollments.watch',
    );
    socket.emit('enrollments.watch', { courseId: 0 });

    await expect(acknowledgement).resolves.toEqual({
      error: 'courseId must be a positive integer',
    });
    socket.close();
  });
});
