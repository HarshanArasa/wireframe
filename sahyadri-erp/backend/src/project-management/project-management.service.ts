import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DocumentCategory, ProjectType, TopicStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../common/decorators';

/** Simple Jaccard token similarity used for duplicate topic checking (0..100). */
export function computeTopicSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2),
    );
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const w of setA) if (setB.has(w)) intersection++;
  const union = new Set([...setA, ...setB]).size;
  return Number(((intersection / union) * 100).toFixed(2));
}

@Injectable()
export class ProjectManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listProjects(departmentId?: string, projectType?: ProjectType) {
    return this.prisma.project.findMany({
      where: {
        ...(departmentId ? { departmentId } : {}),
        ...(projectType ? { projectType } : {}),
      },
      include: {
        department: true,
        academicYear: true,
        previousProject: true,
        _count: { select: { groups: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createGroup(
    actor: AuthenticatedUser,
    body: {
      projectId: string;
      groupCode: string;
      memberStudentIds: string[];
      previousGroupId?: string;
    },
  ) {
    const project = await this.prisma.project.findUnique({ where: { id: body.projectId } });
    if (!project) throw new NotFoundException('Project not found');

    const config = await this.prisma.workflowConfiguration.findUnique({
      where: {
        departmentId_academicYearId_projectType: {
          departmentId: project.departmentId,
          academicYearId: project.academicYearId,
          projectType: project.projectType,
        },
      },
    });
    const minSize = config?.minGroupSize ?? 1;
    const maxSize = config?.maxGroupSize ?? 4;
    const minCgpa = Number(config?.minCgpa ?? 0);

    const uniqueIds = Array.from(new Set(body.memberStudentIds));
    if (uniqueIds.length < minSize || uniqueIds.length > maxSize) {
      throw new BadRequestException(`Group size must be between ${minSize} and ${maxSize}`);
    }

    const students = await this.prisma.student.findMany({ where: { id: { in: uniqueIds } } });
    if (students.length !== uniqueIds.length) throw new BadRequestException('Invalid student ID(s)');

    for (const st of students) {
      if (Number(st.cgpa) < minCgpa) {
        throw new BadRequestException(`Student ${st.usn} does not meet minimum CGPA ${minCgpa}`);
      }
      const existingActive = await this.prisma.projectGroupMember.findFirst({
        where: {
          studentId: st.id,
          isActive: true,
          group: { project: { projectType: project.projectType, academicYearId: project.academicYearId } },
        },
      });
      if (existingActive) {
        throw new BadRequestException(`Student ${st.usn} is already in an active ${project.projectType} group`);
      }
    }

    const group = await this.prisma.$transaction(async (tx) => {
      const created = await tx.projectGroup.create({
        data: {
          projectId: project.id,
          groupCode: body.groupCode,
          previousGroupId: body.previousGroupId ?? null,
          status: 'FORMING',
          members: {
            create: uniqueIds.map((studentId, idx) => ({
              studentId,
              isActive: true,
              isLeader: idx === 0,
            })),
          },
        },
        include: { members: { include: { student: true } } },
      });
      return created;
    });

    await this.audit.log(actor.id, 'GROUP_CREATED', 'ProjectGroup', group.id, { groupCode: group.groupCode });
    return group;
  }

  async setGroupFreeze(actor: AuthenticatedUser, groupId: string, freeze: boolean, reason?: string) {
    const group = await this.prisma.projectGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');
    const updated = await this.prisma.projectGroup.update({
      where: { id: groupId },
      data: {
        isFrozen: freeze,
        frozenAt: freeze ? new Date() : null,
        frozenReason: reason ?? null,
        status: freeze ? 'FROZEN' : 'FORMING',
      },
    });
    await this.audit.log(actor.id, freeze ? 'GROUP_FROZEN' : 'GROUP_UNFROZEN', 'ProjectGroup', groupId, { reason });
    return updated;
  }

  async addMember(actor: AuthenticatedUser, groupId: string, studentId: string) {
    const group = await this.prisma.projectGroup.findUnique({
      where: { id: groupId },
      include: { project: true, members: { where: { isActive: true } } },
    });
    if (!group) throw new NotFoundException('Group not found');

    if (group.isFrozen && !actor.permissions.includes('PROJ_GROUP_FREEZE')) {
      throw new ForbiddenException('Group is frozen; coordinator permission required');
    }

    const config = await this.prisma.workflowConfiguration.findUnique({
      where: {
        departmentId_academicYearId_projectType: {
          departmentId: group.project.departmentId,
          academicYearId: group.project.academicYearId,
          projectType: group.project.projectType,
        },
      },
    });
    const maxSize = config?.maxGroupSize ?? 4;
    if (group.members.length >= maxSize) {
      throw new BadRequestException(`Group already reached maximum size ${maxSize}`);
    }

    const member = await this.prisma.projectGroupMember.create({
      data: { groupId, studentId, isActive: true },
    });
    await this.audit.log(actor.id, 'GROUP_MEMBER_ADDED', 'ProjectGroup', groupId, { studentId });
    return member;
  }

  async allocateGuide(actor: AuthenticatedUser, groupId: string, facultyId: string, reason?: string) {
    const group = await this.prisma.projectGroup.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    const faculty = await this.prisma.faculty.findUnique({ where: { id: facultyId } });
    if (!faculty) throw new NotFoundException('Faculty not found');

    const activeCount = await this.prisma.projectGuideAssignment.count({
      where: { facultyId, isActive: true },
    });
    if (activeCount >= faculty.maxGroups) {
      throw new BadRequestException(`Faculty reached max group limit (${faculty.maxGroups})`);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const prev = await tx.projectGuideAssignment.findFirst({ where: { groupId, isActive: true } });
      if (prev) {
        await tx.projectGuideAssignment.update({
          where: { id: prev.id },
          data: { isActive: false, endedAt: new Date() },
        });
      }
      return tx.projectGuideAssignment.create({
        data: { groupId, facultyId, previousGuideId: prev?.facultyId ?? null, isActive: true, reason: reason ?? null },
        include: { faculty: { include: { user: { select: { fullName: true } } } } },
      });
    });

    await this.audit.log(actor.id, 'GUIDE_ALLOCATED', 'ProjectGroup', groupId, { facultyId, reason });
    return result;
  }

  async submitTopics(
    actor: AuthenticatedUser,
    groupId: string,
    statements: { title: string; description: string; previousTopicId?: string; topicSource?: string }[],
  ) {
    const group = await this.prisma.projectGroup.findUnique({
      where: { id: groupId },
      include: { project: true },
    });
    if (!group) throw new NotFoundException('Group not found');

    if (group.project.projectType === ProjectType.MINI && statements.length !== 3) {
      throw new BadRequestException('Mini Project requires exactly 3 problem statements');
    }

    const existingTopics = await this.prisma.projectTopic.findMany({
      where: { groupId: { not: groupId } },
      select: { id: true, title: true, description: true },
    });

    const created: any[] = [];
    for (let i = 0; i < statements.length; i++) {
      const st = statements[i];
      let maxSim = 0;
      let similarToId: string | null = null;
      for (const ex of existingTopics) {
        const sim = computeTopicSimilarity(`${st.title} ${st.description}`, `${ex.title} ${ex.description}`);
        if (sim > maxSim) {
          maxSim = sim;
          similarToId = ex.id;
        }
      }
      const topic = await this.prisma.projectTopic.create({
        data: {
          groupId,
          statementIndex: i + 1,
          title: st.title,
          description: st.description,
          topicSource: st.topicSource ?? (st.previousTopicId ? 'CONTINUED_MINI' : 'NEW'),
          previousTopicId: st.previousTopicId ?? null,
          similarityScore: maxSim,
          similarToId,
          submittedById: actor.id,
          status: TopicStatus.SUBMITTED,
        },
      });
      created.push(topic);
    }

    await this.audit.log(actor.id, 'TOPICS_SUBMITTED', 'ProjectGroup', groupId, { count: created.length });
    return created;
  }

  async decideTopic(
    actor: AuthenticatedUser,
    topicId: string,
    stage: 'GUIDE' | 'COORDINATOR',
    decision: 'APPROVED' | 'REJECTED',
    comments?: string,
  ) {
    const topic = await this.prisma.projectTopic.findUnique({ where: { id: topicId } });
    if (!topic) throw new NotFoundException('Topic not found');

    if (decision === 'APPROVED' && Number(topic.similarityScore ?? 0) >= 80) {
      throw new BadRequestException('Topic similarity >= 80% with an existing record; cannot auto-approve duplicate');
    }

    await this.prisma.projectTopicApproval.create({
      data: { topicId, reviewerId: actor.id, reviewerStage: stage, decision, comments: comments ?? null },
    });

    const approvals = await this.prisma.projectTopicApproval.findMany({ where: { topicId } });
    const guideApproved = approvals.some((a) => a.reviewerStage === 'GUIDE' && a.decision === 'APPROVED');
    const coordApproved = approvals.some((a) => a.reviewerStage === 'COORDINATOR' && a.decision === 'APPROVED');

    let nextStatus: TopicStatus = TopicStatus.REJECTED;
    if (decision === 'APPROVED') {
      nextStatus =
        guideApproved && coordApproved
          ? TopicStatus.APPROVED
          : stage === 'GUIDE'
            ? TopicStatus.GUIDE_APPROVED
            : TopicStatus.COORDINATOR_APPROVED;
    }

    const updated = await this.prisma.projectTopic.update({
      where: { id: topicId },
      data: {
        status: nextStatus,
        approvedAt: nextStatus === TopicStatus.APPROVED ? new Date() : null,
      },
    });
    await this.audit.log(actor.id, `TOPIC_${decision}`, 'ProjectTopic', topicId, { stage, nextStatus });
    return updated;
  }

  async addDiaryEntry(actor: AuthenticatedUser, groupId: string, weekNumber: number, description: string) {
    const entry = await this.prisma.projectDiaryEntry.create({
      data: { groupId, weekNumber, entryDate: new Date(), description, guideStatus: 'PENDING' },
    });
    await this.audit.log(actor.id, 'DIARY_ADDED', 'ProjectDiaryEntry', entry.id, { groupId, weekNumber });
    return entry;
  }

  async reviewDiaryEntry(actor: AuthenticatedUser, entryId: string, comment: string) {
    const entry = await this.prisma.projectDiaryEntry.update({
      where: { id: entryId },
      data: { guideStatus: 'REVIEWED', guideComment: comment, reviewedAt: new Date() },
    });
    await this.audit.log(actor.id, 'DIARY_REVIEWED', 'ProjectDiaryEntry', entryId);
    return entry;
  }

  async enterStageMark(
    actor: AuthenticatedUser,
    body: {
      groupId: string;
      reviewId: string;
      studentId: string;
      heading: string;
      maxMarks: number;
      marks?: number | null;
      isAbsent: boolean;
      feedback?: string;
    },
  ) {
    const review = await this.prisma.projectReview.findUnique({ where: { id: body.reviewId } });
    if (!review) throw new NotFoundException('Review not found');
    if (review.isLocked) throw new BadRequestException('Review marks are locked; reopen with reason first');

    if (!body.isAbsent) {
      if (body.marks === undefined || body.marks === null || body.marks < 0 || body.marks > body.maxMarks) {
        throw new BadRequestException(`Marks must be between 0 and ${body.maxMarks}`);
      }
    }

    const record = await this.prisma.projectStageMark.upsert({
      where: {
        reviewId_studentId_evaluatorId_heading: {
          reviewId: body.reviewId,
          studentId: body.studentId,
          evaluatorId: actor.id,
          heading: body.heading,
        },
      },
      update: {
        marks: body.isAbsent ? null : body.marks,
        isAbsent: body.isAbsent,
        feedback: body.feedback ?? null,
        evaluatedAt: new Date(),
      },
      create: {
        groupId: body.groupId,
        reviewId: body.reviewId,
        studentId: body.studentId,
        evaluatorId: actor.id,
        heading: body.heading,
        maxMarks: body.maxMarks,
        marks: body.isAbsent ? null : body.marks,
        isAbsent: body.isAbsent,
        feedback: body.feedback ?? null,
      },
    });
    await this.audit.log(actor.id, 'STAGE_MARK_ENTERED', 'ProjectStageMark', record.id, {
      studentId: body.studentId,
      isAbsent: body.isAbsent,
    });
    return record;
  }

  async uploadDocumentVersion(
    actor: AuthenticatedUser,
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
    if (body.category === DocumentCategory.FINAL_REPORT && body.mimeType !== 'application/pdf') {
      throw new BadRequestException('Final report must be PDF only');
    }

    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.projectDocument.upsert({
        where: { groupId_category: { groupId: body.groupId, category: body.category } },
        update: {},
        create: { groupId: body.groupId, category: body.category, activeVersion: 0, status: 'SUBMITTED' },
      });

      const attempts = await tx.documentVersion.count({ where: { documentId: doc.id } });
      if (body.category === DocumentCategory.FINAL_REPORT && attempts >= 4) {
        throw new BadRequestException('Maximum 4 final report upload attempts reached');
      }

      await tx.documentVersion.updateMany({ where: { documentId: doc.id }, data: { isActive: false } });
      const nextAttempt = attempts + 1;
      const version = await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          attemptNumber: nextAttempt,
          fileName: body.fileName,
          mimeType: body.mimeType,
          sizeBytes: body.sizeBytes,
          storagePath: body.storagePath,
          uploadedById: actor.id,
          isActive: true,
          comments: body.comments ?? null,
        },
      });
      await tx.projectDocument.update({
        where: { id: doc.id },
        data: { activeVersion: nextAttempt, status: 'SUBMITTED' },
      });
      await this.audit.log(actor.id, 'DOCUMENT_UPLOADED', 'ProjectDocument', doc.id, {
        category: body.category,
        attemptNumber: nextAttempt,
      });
      return version;
    });
  }

  async submitPlagiarismCheck(
    actor: AuthenticatedUser,
    groupId: string,
    sourceFilePath: string,
  ) {
    const count = await this.prisma.plagiarismReport.count({ where: { groupId } });
    const record = await this.prisma.plagiarismReport.create({
      data: {
        groupId,
        attemptNumber: count + 1,
        sourceFilePath,
        status: 'PENDING',
      },
    });
    await this.audit.log(actor.id, 'PLAGIARISM_SUBMITTED', 'PlagiarismReport', record.id, {
      attemptNumber: record.attemptNumber,
    });
    return record;
  }

  async verifyPlagiarism(
    actor: AuthenticatedUser,
    reportId: string,
    body: { status: 'ACCEPTED' | 'REJECTED'; similarityPct?: number; plagReportPath?: string; reason?: string },
  ) {
    const updated = await this.prisma.plagiarismReport.update({
      where: { id: reportId },
      data: {
        status: body.status,
        similarityPct: body.similarityPct ?? null,
        plagReportPath: body.plagReportPath ?? null,
        reason: body.reason ?? null,
        verifiedAt: new Date(),
      },
    });
    await this.audit.log(actor.id, `PLAGIARISM_${body.status}`, 'PlagiarismReport', reportId, {
      similarityPct: body.similarityPct,
    });
    return updated;
  }
}
