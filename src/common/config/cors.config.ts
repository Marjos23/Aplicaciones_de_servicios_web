import {
  CorsOptions,
  CustomOrigin,
} from '@nestjs/common/interfaces/external/cors-options.interface';
import { ConfigService } from '@nestjs/config';

export function corsOriginList(rawOrigins?: string): string[] {
  return (rawOrigins ?? 'http://localhost:5173')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function corsOriginCallback(): CustomOrigin {
  return (origin, callback) => {
    const allowedOrigins = corsOriginList(process.env.CORS_ORIGINS);
    callback(null, origin === undefined || allowedOrigins.includes(origin));
  };
}

export function corsOptions(config: ConfigService): CorsOptions {
  const origin = corsOriginList(config.getOrThrow<string>('CORS_ORIGINS'));

  return {
    origin,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
}
