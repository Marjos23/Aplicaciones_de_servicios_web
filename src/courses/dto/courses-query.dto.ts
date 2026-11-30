import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/**
 * Contrato de la consulta de GET /courses (Semana 6, sesión 11).
 *
 * Cada parámetro tiene una responsabilidad: level reduce el conjunto,
 * page y limit seleccionan una ventana y sortBy/order hacen que esa
 * ventana sea estable. Los valores por defecto permiten seguir usando
 * GET /courses sin parámetros.
 */
export class CoursesQueryDto {
  @ApiPropertyOptional({ example: 'beginner' })
  @IsOptional()
  @IsString()
  level?: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;

  // El nombre de una columna no puede parametrizarse: solo se aceptan
  // campos de una lista cerrada. Cualquier otro valor responde 400.
  @ApiPropertyOptional({ enum: ['id', 'title', 'level'], default: 'id' })
  @IsOptional()
  @IsIn(['id', 'title', 'level'])
  sortBy: 'id' | 'title' | 'level' = 'id';

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'], default: 'ASC' })
  @IsOptional()
  @Transform(({ value }) => String(value).toUpperCase())
  @IsIn(['ASC', 'DESC'])
  order: 'ASC' | 'DESC' = 'ASC';
}
