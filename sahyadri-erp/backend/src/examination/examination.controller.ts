import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExaminerType } from '@prisma/client';
import { ExaminationService } from './examination.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { AuthenticatedUser, CurrentUser, RequirePermissions } from '../common/decorators';

@ApiTags('Examination')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('examination')
export class ExaminationController {
  constructor(private readonly service: ExaminationService) {}

  @Post('allocations')
  @RequirePermissions('EXAM_INTERNAL_ALLOCATE')
  allocate(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      groupId: string;
      examinerId: string;
      roleType: ExaminerType;
      accessFrom?: string;
      accessUntil?: string;
    },
  ) {
    return this.service.allocateExaminer(user, body);
  }

  @Post('marks')
  @RequirePermissions('EXAM_MARKS_EDIT')
  enterMark(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.service.enterExamMark(user, body);
  }

  @Post('results/:groupId/:studentId')
  @RequirePermissions('EXAM_RESULT_CALCULATE')
  calculateResult(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId') groupId: string,
    @Param('studentId') studentId: string,
    @Body() body: { attemptNo?: number },
  ) {
    return this.service.calculateAndSaveResult(user, groupId, studentId, body?.attemptNo ?? 1);
  }
}
