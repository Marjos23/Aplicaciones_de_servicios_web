import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateStudentStatusDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  isActive: boolean;
}
