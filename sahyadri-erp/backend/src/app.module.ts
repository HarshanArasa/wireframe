import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './common/prisma.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { PermissionsModule } from './permissions/permissions.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ProjectManagementModule } from './project-management/project-management.module';
import { ExaminationModule } from './examination/examination.module';
import { SkillLabModule } from './skill-lab/skill-lab.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuditModule,
    AuthModule,
    PermissionsModule,
    NotificationsModule,
    ProjectManagementModule,
    ExaminationModule,
    SkillLabModule,
  ],
})
export class AppModule {}
