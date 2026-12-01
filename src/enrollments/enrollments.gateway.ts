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
import { corsOriginList } from '../common/config/cors.config';
import {
  ENROLLMENT_CREATED_EVENT,
  EnrollmentCreatedEvent,
} from './enrollments.events';

@WebSocketGateway({
  namespace: '/events',
  cors: {
    origin: corsOriginList(process.env.CORS_ORIGINS),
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
  handleWatch(
    @ConnectedSocket() client: Socket,
    @MessageBody() body?: { courseId?: number },
  ) {
    const courseId = body?.courseId;
    if (typeof courseId === 'number' && Number.isInteger(courseId) && courseId > 0) {
      const room = this.courseRoom(courseId);
      void client.join(room);
      return { event: 'enrollments.watch', data: { watching: room } };
    }

    return { event: 'enrollments.watch', data: { watching: 'all' } };
  }

  emitEnrollmentCreated(payload: EnrollmentCreatedEvent): void {
    this.server?.emit(ENROLLMENT_CREATED_EVENT, payload);
    this.server
      ?.to(this.courseRoom(payload.courseId))
      .emit(ENROLLMENT_CREATED_EVENT, payload);
  }

  private courseRoom(courseId: number): string {
    return `course:${courseId}`;
  }
}
