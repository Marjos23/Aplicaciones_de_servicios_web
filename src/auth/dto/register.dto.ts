import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { MaxUtf8ByteLength } from './max-utf8-byte-length.decorator';

export class RegisterDto {
  @ApiProperty({ example: 'cliente@example.com' })
  @Transform(({ value }) => String(value).trim().toLowerCase())
  @IsEmail()
  email: string;

  @ApiProperty({
    example: 'Password123!',
    minLength: 8,
    maxLength: 72,
    description: 'Maximum 72 UTF-8 bytes (bcrypt limit)',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @MaxUtf8ByteLength(72)
  password: string;
}
