import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ExaminerType } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../common/decorators';

export function calculateExamResult(
  input: {
    stageMarks: number;
    publicationMarks: number;
    intReportMarks: number;
    extReportMarks: number;
    intVivaMarks: number;
    extVivaMarks: number;
  },
  policy: { divisor?: number; rounding?: 'CEIL' | 'ROUND' | 'FLOOR'; passingThreshold?: number } = {},
) {
  const divisor = policy.divisor ?? 2;
  const rounding = policy.rounding ?? 'CEIL';
  const passingThreshold = policy.passingThreshold ?? 50;

  const rawTotal =
    input.stageMarks +
    input.publicationMarks +
    input.intReportMarks +
    input.extReportMarks +
    input.intVivaMarks +
    input.extVivaMarks;

  const divided = rawTotal / divisor;
  const finalScore =
    rounding === 'CEIL' ? Math.ceil(divided) : rounding === 'FLOOR' ? Math.floor(divided) : Math.round(divided);

  return {
    rawTotal,
    finalScore,
    status: finalScore >= passingThreshold ? 'PASS' : 'FAIL',
  };
}

@Injectable()
export class ExaminationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async allocateExaminer(
    actor: AuthenticatedUser,
    body: {
      groupId: string;
      examinerId: string;
      roleType: ExaminerType;
      accessFrom?: string;
      accessUntil?: string;
    },
  ) {
    const plagAccepted = await this.prisma.plagiarismReport.findFirst({
      where: { groupId: body.groupId, status: 'ACCEPTED' },
    });
    if (!plagAccepted) {
      throw new BadRequestException('Cannot allocate examiner until plagiarism check is accepted');
    }

    const alloc = await this.prisma.examinerAllocation.create({
      data: {
        groupId: body.groupId,
        examinerId: body.examinerId,
        roleType: body.roleType,
        accessFrom: body.accessFrom ? new Date(body.accessFrom) : null,
        accessUntil: body.accessUntil ? new Date(body.accessUntil) : null,
      },
    });
    await this.audit.log(actor.id, 'EXAMINER_ALLOCATED', 'ExaminerAllocation', alloc.id, body);
    return alloc;
  }

  async enterExamMark(
    actor: AuthenticatedUser,
    body: {
      groupId: string;
      studentId: string;
      componentKey: 'INT_REPORT' | 'EXT_REPORT' | 'INT_VIVA' | 'EXT_VIVA';
      attemptNo?: number;
      marks?: number | null;
      isAbsent: boolean;
    },
  ) {
    if (!actor.examinerId) {
      throw new ForbiddenException('Only allocated examiners can submit examination marks');
    }
    const alloc = await this.prisma.examinerAllocation.findFirst({
      where: { groupId: body.groupId, examinerId: actor.examinerId, isActive: true },
    });
    if (!alloc) {
      throw new ForbiddenException('Examiner is not allocated to this project group');
    }
    const now = new Date();
    if ((alloc.accessFrom && now < alloc.accessFrom) || (alloc.accessUntil && now > alloc.accessUntil)) {
      throw new ForbiddenException('Outside allocated examination access window');
    }

    const attemptNo = body.attemptNo ?? 1;

    // Viva marks require corresponding Report marks to be entered first
    if (body.componentKey === 'INT_VIVA' || body.componentKey === 'EXT_VIVA') {
      const reportKey = body.componentKey === 'INT_VIVA' ? 'INT_REPORT' : 'EXT_REPORT';
      const reportMark = await this.prisma.examinationMark.findUnique({
        where: {
          groupId_studentId_attemptNo_componentKey: {
            groupId: body.groupId,
            studentId: body.studentId,
            attemptNo,
            componentKey: reportKey,
          },
        },
      });
      if (!reportMark) {
        throw new BadRequestException(`Enter ${reportKey} marks before entering ${body.componentKey} marks`);
      }
    }

    const record = await this.prisma.examinationMark.upsert({
      where: {
        groupId_studentId_attemptNo_componentKey: {
          groupId: body.groupId,
          studentId: body.studentId,
          attemptNo,
          componentKey: body.componentKey,
        },
      },
      update: {
        marks: body.isAbsent ? null : body.marks,
        isAbsent: body.isAbsent,
        submittedAt: new Date(),
      },
      create: {
        groupId: body.groupId,
        studentId: body.studentId,
        examinerId: actor.examinerId,
        attemptNo,
        componentKey: body.componentKey,
        marks: body.isAbsent ? null : body.marks,
        isAbsent: body.isAbsent,
      },
    });
    await this.audit.log(actor.id, 'EXAM_MARK_ENTERED', 'ExaminationMark', record.id, body);
    return record;
  }

  async calculateAndSaveResult(actor: AuthenticatedUser, groupId: string, studentId: string, attemptNo = 1) {
    const group = await this.prisma.projectGroup.findUnique({
      where: { id: groupId },
      include: { project: true },
    });
    if (!group) throw new NotFoundException('Group not found');

    const config = await this.prisma.workflowConfiguration.findUnique({
      where: {
        departmentId_academicYearId_projectType: {
          departmentId: group.project.departmentId,
          academicYearId: group.project.academicYearId,
          projectType: group.project.projectType,
        },
      },
    });

    const stageRows = await this.prisma.projectStageMark.findMany({ where: { groupId, studentId } });
    const stageMarks = stageRows.reduce((acc, r) => acc + (r.isAbsent ? 0 : Number(r.marks ?? 0)), 0);

    const pubRows = await this.prisma.projectPublication.findMany({
      where: { groupId, verificationStatus: 'VERIFIED' },
    });
    const publicationMarks = pubRows.reduce((acc, r) => acc + Number(r.awardedMarks ?? 0), 0);

    const examRows = await this.prisma.examinationMark.findMany({ where: { groupId, studentId, attemptNo } });
    const getComp = (k: string) => {
      const row = examRows.find((r) => r.componentKey === k);
      return row && !row.isAbsent ? Number(row.marks ?? 0) : 0;
    };

    const intReportMarks = getComp('INT_REPORT');
    const extReportMarks = getComp('EXT_REPORT');
    const intVivaMarks = getComp('INT_VIVA');
    const extVivaMarks = getComp('EXT_VIVA');

    const formula = (config?.examFormulaJson as any) ?? {};
    const calc = calculateExamResult(
      { stageMarks, publicationMarks, intReportMarks, extReportMarks, intVivaMarks, extVivaMarks },
      formula,
    );

    const saved = await this.prisma.examinationResult.upsert({
      where: { groupId_studentId_attemptNo: { groupId, studentId, attemptNo } },
      update: {
        stageMarks,
        publicationMarks,
        intReportMarks,
        extReportMarks,
        intVivaMarks,
        extVivaMarks,
        rawTotal: calc.rawTotal,
        finalScore: calc.finalScore,
        status: formula.confirmedByExamSection ? calc.status : 'PENDING_POLICY_CONFIRMATION',
        calculatedAt: new Date(),
      },
      create: {
        groupId,
        studentId,
        attemptNo,
        stageMarks,
        publicationMarks,
        intReportMarks,
        extReportMarks,
        intVivaMarks,
        extVivaMarks,
        rawTotal: calc.rawTotal,
        finalScore: calc.finalScore,
        status: formula.confirmedByExamSection ? calc.status : 'PENDING_POLICY_CONFIRMATION',
      },
    });
    await this.audit.log(actor.id, 'RESULT_CALCULATED', 'ExaminationResult', saved.id, calc);
    return saved;
  }
}
