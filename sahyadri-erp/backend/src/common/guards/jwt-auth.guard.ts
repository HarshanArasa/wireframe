import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import * as crypto from 'crypto';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const token = authHeader.slice(7);
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const session = await this.prisma.userSession.findUnique({ where: { tokenHash } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session revoked or expired');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        permissions: { include: { permission: true } },
        studentProfile: true,
        facultyProfile: true,
        examinerProfile: true,
      },
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account inactive');
    }

    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      departmentId: user.departmentId,
      permissions: Array.from(new Set(user.permissions.map((up) => up.permission.code))),
      studentId: user.studentProfile?.id ?? null,
      facultyId: user.facultyProfile?.id ?? null,
      examinerId: user.examinerProfile?.id ?? null,
    };
    return true;
  }
}
