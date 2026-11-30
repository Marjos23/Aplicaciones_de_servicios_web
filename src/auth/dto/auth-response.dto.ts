import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../users/user-role.enum';

export class RegisteredUserDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'cliente@example.com' })
  email: string;

  @ApiProperty({ example: '2026-11-29T12:00:00.000Z' })
  createdAt: Date;
}

export class AuthenticatedUserDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'cliente@example.com' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.STUDENT })
  role: UserRole;
}

export class SessionUserDto extends AuthenticatedUserDto {
  @ApiProperty({ example: '2026-11-29T12:00:00.000Z' })
  createdAt: Date;
}

export class LoginResponseDto {
  @ApiProperty({ description: 'Token JWT enviado como Bearer en las rutas protegidas.' })
  accessToken: string;

  @ApiProperty({ type: SessionUserDto })
  user: SessionUserDto;
}
