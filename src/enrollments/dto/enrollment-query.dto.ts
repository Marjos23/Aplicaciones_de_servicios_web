import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBooleanString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/**
 * Contrato de la consulta de GET /enrollments (Semana 6, sesión 12).
 *
 * Filtros combinables: un parámetro ausente no restringe la consulta.
 * activeOnly se conserva como texto validado porque llega desde la URL;
 * en el servicio se interpreta con una comparación explícita, nunca con
 * Boolean(activeOnly), porque Boolean('false') sería true.
 */
export class EnrollmentQueryDto {
  @ApiPropertyOptional({ example: 'nest' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  studentId?: number;

  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  courseId?: number;

  @ApiPropertyOptional({ example: 'true', enum: ['true', 'false'] })
  @IsOptional()
  @IsBooleanString()
  activeOnly?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;
}
