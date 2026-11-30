import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({
    oneOf: [
      { type: 'string' },
      { type: 'array', items: { type: 'string' } },
    ],
    example: 'Bad Request',
  })
  message: string | string[];

  @ApiProperty({ example: '/v1/courses' })
  path: string;

  @ApiProperty({ example: '2026-11-29T12:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: '2f8c1e4a-6b90-4f6e-9f5d-1a2b3c4d5e6f' })
  requestId: string;
}
