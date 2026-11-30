import { ApiProperty } from '@nestjs/swagger';

export class StudentResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Ana Pérez' })
  name: string;

  @ApiProperty({ example: 'ana@example.com' })
  email: string;

  @ApiProperty({ example: 21 })
  age: number;

  @ApiProperty({ example: 'Software' })
  career: string;

  @ApiProperty({ example: 3 })
  semester: number;

  @ApiProperty({ example: true })
  isActive: boolean;
}
