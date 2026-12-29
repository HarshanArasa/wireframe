import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../common/decorators';

@Injectable()
export class SkillLabService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listCourses() {
    return this.prisma.skillLabCourse.findMany({
      include: { provider: true, _count: { select: { allocations: true, preferences: true } } },
      orderBy: { code: 'asc' },
    });
  }

  async allocateSeat(actor: AuthenticatedUser, courseId: string, studentId: string, policyUsed = 'MANUAL') {
    return this.prisma.$transaction(async (tx) => {
      const course = await tx.skillLabCourse.findUnique({ where: { id: courseId } });
      if (!course) throw new NotFoundException('Skill Lab course not found');
      if (course.isFrozen) throw new BadRequestException('Course is frozen; unfreeze with reason first');

      const confirmedCount = await tx.skillLabAllocation.count({
        where: { courseId, status: { in: ['SUGGESTED', 'CONFIRMED'] } },
      });
      if (confirmedCount >= course.maxSeats) {
        throw new BadRequestException(`Seat limit reached (${course.maxSeats}/${course.maxSeats})`);
      }

      const allocation = await tx.skillLabAllocation.upsert({
        where: { courseId_studentId: { courseId, studentId } },
        update: { status: 'CONFIRMED', policyUsed },
        create: { courseId, studentId, status: 'CONFIRMED', policyUsed },
      });
      await this.audit.log(actor.id, 'SKILL_SEAT_ALLOCATED', 'SkillLabAllocation', allocation.id, {
        courseId,
        studentId,
      });
      return allocation;
    });
  }

  async enterMarks(actor: AuthenticatedUser, courseId: string, studentId: string, marks: number, minGradeCard = 50) {
    if (marks < 0 || marks > 100) {
      throw new BadRequestException('Skill Lab marks must be between 0 and 100');
    }
    const course = await this.prisma.skillLabCourse.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');
    if (course.isFrozen) throw new BadRequestException('Course is frozen');

    const record = await this.prisma.skillLabMark.upsert({
      where: { courseId_studentId: { courseId, studentId } },
      update: { marks, showOnGradeCard: marks >= minGradeCard },
      create: { courseId, studentId, marks, showOnGradeCard: marks >= minGradeCard },
    });
    await this.audit.log(actor.id, 'SKILL_MARKS_ENTERED', 'SkillLabMark', record.id, { marks });
    return record;
  }

  async setCourseFreeze(actor: AuthenticatedUser, courseId: string, freeze: boolean, reason: string) {
    const course = await this.prisma.skillLabCourse.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');
    const prev = course.status;
    const next = freeze ? 'FROZEN' : 'OPEN';

    const updated = await this.prisma.$transaction([
      this.prisma.skillLabCourse.update({ where: { id: courseId }, data: { isFrozen: freeze, status: next } }),
      this.prisma.skillLabFreezeLog.create({
        data: { courseId, actorId: actor.id, previousStatus: prev, newStatus: next, reason },
      }),
    ]);
    await this.audit.log(actor.id, freeze ? 'SKILL_FROZEN' : 'SKILL_UNFROZEN', 'SkillLabCourse', courseId, { reason });
    return updated[0];
  }

  async verifyCertificate(actor: AuthenticatedUser, certId: string, status: 'VERIFIED' | 'REJECTED', comments?: string) {
    const updated = await this.prisma.skillLabCertificate.update({
      where: { id: certId },
      data: { status, comments: comments ?? null, verifiedAt: new Date() },
    });
    await this.audit.log(actor.id, `SKILL_CERT_${status}`, 'SkillLabCertificate', certId);
    return updated;
  }
}
