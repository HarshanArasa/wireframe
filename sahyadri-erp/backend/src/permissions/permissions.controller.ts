import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { AuthenticatedUser, CurrentUser, RequirePermissions } from '../common/decorators';

class GrantPermissionDto {
  @IsString()
  userId: string;

  @IsString()
  permissionCode: string;

  @IsOptional()
  @IsString()
  departmentId?: string;
}

@ApiTags('Permissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('permissions')
export class PermissionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequirePermissions('USER_VIEW')
  listCatalog() {
    return this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] });
  }

  @Get('users/:userId')
  @RequirePermissions('USER_VIEW')
  listUserPermissions(@Param('userId') userId: string) {
    return this.prisma.userPermission.findMany({
      where: { userId },
      include: { permission: true, department: true },
    });
  }

  @Post('grant')
  @RequirePermissions('USER_VIEW')
  async grant(@Body() dto: GrantPermissionDto, @CurrentUser() actor: AuthenticatedUser) {
    const permission = await this.prisma.permission.findUniqueOrThrow({ where: { code: dto.permissionCode } });
    const existing = await this.prisma.userPermission.findFirst({
      where: { userId: dto.userId, permissionId: permission.id, departmentId: dto.departmentId ?? null },
    });
    if (existing) return existing;

    const record = await this.prisma.userPermission.create({
      data: {
        userId: dto.userId,
        permissionId: permission.id,
        departmentId: dto.departmentId ?? null,
        grantedById: actor.id,
      },
    });
    await this.audit.log(actor.id, 'PERMISSION_GRANTED', 'UserPermission', record.id, dto);
    return record;
  }

  @Delete(':id')
  @RequirePermissions('USER_VIEW')
  async revoke(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    const deleted = await this.prisma.userPermission.delete({ where: { id } });
    await this.audit.log(actor.id, 'PERMISSION_REVOKED', 'UserPermission', id, deleted);
    return { message: 'Permission revoked' };
  }
}
