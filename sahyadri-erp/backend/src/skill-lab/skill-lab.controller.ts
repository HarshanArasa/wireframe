import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkillLabService } from './skill-lab.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { AuthenticatedUser, CurrentUser, RequirePermissions } from '../common/decorators';

@ApiTags('Skill Lab')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('skill-lab')
export class SkillLabController {
  constructor(private readonly service: SkillLabService) {}

  @Get('courses')
  @RequirePermissions('SKILL_VIEW')
  listCourses() {
    return this.service.listCourses();
  }

  @Post('allocations')
  @RequirePermissions('SKILL_ALLOCATION_MANAGE')
  allocate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { courseId: string; studentId: string; policyUsed?: string },
  ) {
    return this.service.allocateSeat(user, body.courseId, body.studentId, body.policyUsed);
  }

  @Post('marks')
  @RequirePermissions('SKILL_MARKS_ENTER')
  enterMarks(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { courseId: string; studentId: string; marks: number; minGradeCard?: number },
  ) {
    return this.service.enterMarks(user, body.courseId, body.studentId, body.marks, body.minGradeCard);
  }

  @Patch('courses/:id/freeze')
  @RequirePermissions('SKILL_RECORD_FREEZE')
  freeze(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() body: { reason: string }) {
    return this.service.setCourseFreeze(user, id, true, body.reason);
  }

  @Patch('courses/:id/unfreeze')
  @RequirePermissions('SKILL_RECORD_UNFREEZE')
  unfreeze(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() body: { reason: string }) {
    return this.service.setCourseFreeze(user, id, false, body.reason);
  }

  @Patch('certificates/:id/verify')
  @RequirePermissions('SKILL_CERT_VERIFY')
  verifyCert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { status: 'VERIFIED' | 'REJECTED'; comments?: string },
  ) {
    return this.service.verifyCertificate(user, id, body.status, body.comments);
  }
}
