import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto';

export class CourseResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'NestJS avanzado' })
  title: string;

  @ApiProperty({ enum: ['beginner', 'intermediate', 'advanced'] })
  level: string;

  @ApiProperty({ type: Number, nullable: true, example: 3 })
  createdByUserId: number | null;
}

export class PaginatedCoursesResponseDto {
  @ApiProperty({ type: [CourseResponseDto] })
  items: CourseResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
