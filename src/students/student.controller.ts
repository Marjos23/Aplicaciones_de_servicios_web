import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { ParseIntPipe } from '../common/pipes/parse-int.pipe';
import { EnrollmentResponseDto } from '../enrollments/dto/enrollment-response.dto';
import { UserRole } from '../users/user-role.enum';
import { CreateStudentDto } from './dto/create-student.dto';
import { StudentQueryDto } from './dto/student-query.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto';
import { StudentResponseDto } from './dto/student-response.dto';
import { StudentService } from './student.service';

@ApiTags('students')
@Controller({ path: 'students', version: '1' })
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get()
  @ApiOperation({ summary: 'Listar estudiantes con filtros combinables' })
  @ApiOkResponse({ type: [StudentResponseDto] })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  findAll(@Query() query: StudentQueryDto) {
    return this.studentService.findAll(query);
  }

  // Esta ruta se declara antes que ':id' para que 'enrollments' no se
  // interprete como un identificador.
  @Get(':studentId/enrollments')
  @ApiOperation({ summary: 'Listar las matrículas de un estudiante' })
  @ApiParam({ name: 'studentId', type: Number })
  @ApiOkResponse({ type: [EnrollmentResponseDto] })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findEnrollments(@Param('studentId', ParseIntPipe) studentId: number) {
    return this.studentService.findEnrollments(studentId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un estudiante por id' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ type: StudentResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.studentService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Crear un estudiante como admin o docente' })
  @ApiBearerAuth('bearer')
  @ApiCreatedResponse({ type: StudentResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  create(@Body() body: CreateStudentDto) {
    return this.studentService.create(body);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Modificar los campos enviados de un estudiante' })
  @ApiBearerAuth('bearer')
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ type: StudentResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateStudentDto,
  ) {
    return this.studentService.update(id, body);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Activar o desactivar un estudiante' })
  @ApiBearerAuth('bearer')
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ type: StudentResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateStudentStatusDto,
  ) {
    return this.studentService.updateStatus(id, body.isActive);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Eliminar un estudiante sin matrículas' })
  @ApiBearerAuth('bearer')
  @ApiParam({ name: 'id', type: Number })
  @ApiNoContentResponse({ description: 'Estudiante eliminado' })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.studentService.remove(id);
  }
}
