import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
  ) {}

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.usernameOrEmail }, { username: dto.usernameOrEmail }],
      },
      include: {
        permissions: { include: { permission: true } },
        studentProfile: true,
        facultyProfile: true,
        examinerProfile: true,
        department: true,
      },
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid credentials');
    }

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = this.jwtService.sign({ sub: user.id });
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);

    await this.prisma.userSession.create({
      data: { userId: user.id, tokenHash, expiresAt, ipAddress, userAgent },
    });

    await this.audit.log(user.id, 'LOGIN', 'User', user.id);

    return {
      accessToken: token,
      expiresAt,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        department: user.department,
        permissions: Array.from(new Set(user.permissions.map((up) => up.permission.code))),
        studentId: user.studentProfile?.id ?? null,
        facultyId: user.facultyProfile?.id ?? null,
        examinerId: user.examinerProfile?.id ?? null,
      },
    };
  }

  async logout(token: string, userId: string) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await this.prisma.userSession.updateMany({
      where: { tokenHash, userId },
      data: { revokedAt: new Date() },
    });
    await this.audit.log(userId, 'LOGOUT', 'User', userId);
    return { message: 'Logged out' };
  }

  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return { message: 'If the account exists, reset instructions have been queued.' };

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
    await this.audit.log(user.id, 'PASSWORD_RESET_REQUESTED', 'User', user.id);
    return { message: 'Reset token created', resetTokenDevOnly: process.env.NODE_ENV === 'production' ? undefined : rawToken };
  }

  async resetPassword(rawToken: string, newPassword: string) {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const record = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      this.prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.userSession.updateMany({ where: { userId: record.userId }, data: { revokedAt: new Date() } }),
    ]);
    await this.audit.log(record.userId, 'PASSWORD_RESET_COMPLETED', 'User', record.userId);
    return { message: 'Password updated' };
  }
}
