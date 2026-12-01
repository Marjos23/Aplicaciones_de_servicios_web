import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { corsOriginCallback } from '../common/config/cors.config';
import {
  ENROLLMENT_CREATED_EVENT,
  EnrollmentCreatedEvent,
} from './enrollments.events';

@WebSocketGateway({
  namespace: '/events',
  cors: {
    origin: corsOriginCallback(),
  },
})
export class EnrollmentsGateway implements OnGatewayConnection {
  @WebSocketServer()
  private readonly server?: Server;

  private readonly logger = new Logger(EnrollmentsGateway.name);

  handleConnection(client: Socket): void {
    this.logger.log({
      event: 'ws_connection',
      clientId: client.id,
    });
  }

  @SubscribeMessage('enrollments.watch')
  async handleWatch(
    @ConnectedSocket() client: Socket,
    @MessageBody() body?: { courseId?: number },
  ): Promise<{ watching: string } | { error: string }> {
    const courseId = body?.courseId;
    if (
      courseId !== undefined &&
      (!Number.isInteger(courseId) || courseId < 1)
    ) {
      const error = { error: 'courseId must be a positive integer' };
      client.emit('enrollments.watch', error);
      return error;
    }

    const watching =
      courseId !== undefined
        ? this.courseRoom(courseId)
        : 'all';
    const previousRooms = [...client.rooms].filter(
      (room) => room === 'all' || room.startsWith('course:'),
    );
    await Promise.all(previousRooms.map((room) => client.leave(room)));
    await client.join(watching);
    client.emit('enrollments.watch', { watching });
    return { watching };
  }

  emitEnrollmentCreated(payload: EnrollmentCreatedEvent): void {
    this.server
      ?.to('all')
      .to(this.courseRoom(payload.courseId))
      .emit(ENROLLMENT_CREATED_EVENT, payload);
  }

  private courseRoom(courseId: number): string {
    return `course:${courseId}`;
  }
}
