import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DocumentCategory, ProjectType } from '@prisma/client';
import { ProjectManagementService } from './project-management.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { AuthenticatedUser, CurrentUser, RequirePermissions } from '../common/decorators';

@ApiTags('Project Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('projects')
export class ProjectManagementController {
  constructor(private readonly service: ProjectManagementService) {}

  @Get()
  @RequirePermissions('PROJ_VIEW')
  list(@Query('departmentId') departmentId?: string, @Query('type') type?: ProjectType) {
    return this.service.listProjects(departmentId, type);
  }

  @Post('groups')
  @RequirePermissions('PROJ_GROUP_MANAGE')
  createGroup(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.service.createGroup(user, body);
  }

  @Patch('groups/:id/freeze')
  @RequirePermissions('PROJ_GROUP_FREEZE')
  freezeGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { freeze: boolean; reason?: string },
  ) {
    return this.service.setGroupFreeze(user, id, body.freeze, body.reason);
  }

  @Post('groups/:id/members')
  @RequirePermissions('PROJ_GROUP_MANAGE')
  addMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { studentId: string },
  ) {
    return this.service.addMember(user, id, body.studentId);
  }

  @Post('groups/:id/guide')
  @RequirePermissions('PROJ_GUIDE_ALLOCATE')
  allocateGuide(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { facultyId: string; reason?: string },
  ) {
    return this.service.allocateGuide(user, id, body.facultyId, body.reason);
  }

  @Post('groups/:id/topics')
  @RequirePermissions('PROJ_TOPIC_SUBMIT')
  submitTopics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { statements: any[] },
  ) {
    return this.service.submitTopics(user, id, body.statements);
  }

  @Post('topics/:topicId/decision')
  @RequirePermissions('PROJ_TOPIC_APPROVE')
  decideTopic(
    @CurrentUser() user: AuthenticatedUser,
    @Param('topicId') topicId: string,
    @Body() body: { stage: 'GUIDE' | 'COORDINATOR'; decision: 'APPROVED' | 'REJECTED'; comments?: string },
  ) {
    return this.service.decideTopic(user, topicId, body.stage, body.decision, body.comments);
  }

  @Post('groups/:id/diary')
  @RequirePermissions('PROJ_DIARY_MANAGE')
  addDiary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { weekNumber: number; description: string },
  ) {
    return this.service.addDiaryEntry(user, id, body.weekNumber, body.description);
  }

  @Patch('diary/:entryId/review')
  @RequirePermissions('PROJ_DIARY_MANAGE')
  reviewDiary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entryId') entryId: string,
    @Body() body: { comment: string },
  ) {
    return this.service.reviewDiaryEntry(user, entryId, body.comment);
  }

  @Post('stage-marks')
  @RequirePermissions('PROJ_MARKS_ENTER')
  enterStageMark(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.service.enterStageMark(user, body);
  }

  @Post('documents')
  @RequirePermissions('PROJ_DOC_UPLOAD')
  uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      groupId: string;
      category: DocumentCategory;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      storagePath: string;
      comments?: string;
    },
  ) {
    return this.service.uploadDocumentVersion(user, body);
  }

  @Post('groups/:id/plagiarism')
  @RequirePermissions('PROJ_DOC_UPLOAD')
  submitPlagiarism(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { sourceFilePath: string },
  ) {
    return this.service.submitPlagiarismCheck(user, id, body.sourceFilePath);
  }

  @Patch('plagiarism/:reportId')
  @RequirePermissions('PROJ_PLAGIARISM_MANAGE')
  verifyPlagiarism(
    @CurrentUser() user: AuthenticatedUser,
    @Param('reportId') reportId: string,
    @Body() body: { status: 'ACCEPTED' | 'REJECTED'; similarityPct?: number; plagReportPath?: string; reason?: string },
  ) {
    return this.service.verifyPlagiarism(user, reportId, body);
  }
}
