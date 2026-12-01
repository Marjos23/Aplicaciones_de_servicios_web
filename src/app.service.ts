import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'coursehub-api está en linea';
  }

  getHealth() {
    return {
      status: 'ok',
      service: 'coursehub-api',
      timestamp: new Date().toISOString(),
    };
  }
}
