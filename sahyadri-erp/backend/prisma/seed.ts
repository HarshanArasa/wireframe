import { PrismaClient, ProjectType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { ALL_PERMISSIONS } from '../src/common/permissions.constants';

const prisma = new PrismaClient();

async function grant(userId: string, codes: string[], departmentId?: string) {
  for (const code of codes) {
    const perm = await prisma.permission.findUnique({ where: { code } });
    if (!perm) continue;
    await prisma.userPermission.upsert({
      where: {
        userId_permissionId_departmentId: {
          userId,
          permissionId: perm.id,
          departmentId: departmentId ?? '',
        },
      },
      update: {},
      create: {
        userId,
        permissionId: perm.id,
        departmentId: departmentId ?? null,
      },
    }).catch(async () => {
      const existing = await prisma.userPermission.findFirst({
        where: { userId, permissionId: perm.id, departmentId: departmentId ?? null },
      });
      if (!existing) {
        await prisma.userPermission.create({
          data: { userId, permissionId: perm.id, departmentId: departmentId ?? null },
        });
      }
    });
  }
}

async function main() {
  for (const p of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: { module: p.module, description: p.description },
      create: p,
    });
  }

  const cse = await prisma.department.upsert({
    where: { code: 'CSE' },
    update: {},
    create: { code: 'CSE', name: 'Computer Science & Engineering' },
  });
  const ise = await prisma.department.upsert({
    where: { code: 'ISE' },
    update: {},
    create: { code: 'ISE', name: 'Information Science & Engineering' },
  });

  const ay = await prisma.academicYear.upsert({
    where: { label: '2026-27' },
    update: {},
    create: {
      label: '2026-27',
      startDate: new Date('2026-08-01'),
      endDate: new Date('2027-06-30'),
      isCurrent: true,
    },
  });

  // Configurable rules (not hardcoded in business logic)
  await prisma.workflowConfiguration.upsert({
    where: {
      departmentId_academicYearId_projectType: {
        departmentId: cse.id,
        academicYearId: ay.id,
        projectType: ProjectType.MINI,
      },
    },
    update: {},
    create: {
      departmentId: cse.id,
      academicYearId: ay.id,
      projectType: ProjectType.MINI,
      minGroupSize: 1,
      maxGroupSize: 4,
      minCgpa: 0,
      stageConfigJson: [
        { key: 'phase1', label: 'Phase 1 Evaluation', maxMarks: 50 },
        { key: 'phase2', label: 'Phase 2 Implementation', maxMarks: 50 },
      ],
    },
  });

  await prisma.workflowConfiguration.upsert({
    where: {
      departmentId_academicYearId_projectType: {
        departmentId: ise.id,
        academicYearId: ay.id,
        projectType: ProjectType.MINI,
      },
    },
    update: {},
    create: {
      departmentId: ise.id,
      academicYearId: ay.id,
      projectType: ProjectType.MINI,
      minGroupSize: 1,
      maxGroupSize: 4,
      minCgpa: 6.5, // Example configurable branch rule
      stageConfigJson: [
        { key: 'phase1', label: 'Phase 1 Evaluation', maxMarks: 50 },
        { key: 'phase2', label: 'Phase 2 Implementation', maxMarks: 50 },
      ],
    },
  });

  await prisma.workflowConfiguration.upsert({
    where: {
      departmentId_academicYearId_projectType: {
        departmentId: cse.id,
        academicYearId: ay.id,
        projectType: ProjectType.MAJOR,
      },
    },
    update: {},
    create: {
      departmentId: cse.id,
      academicYearId: ay.id,
      projectType: ProjectType.MAJOR,
      minGroupSize: 1,
      maxGroupSize: 4,
      minCgpa: 0,
      stageConfigJson: [
        { key: 'stage1', label: 'Stage 1', maxMarks: 5 },
        { key: 'stage2', label: 'Stage 2', maxMarks: 5 },
        { key: 'stage3', label: 'Stage 3', maxMarks: 10 },
        { key: 'stage4', label: 'Stage 4', maxMarks: 30 },
      ],
      publicationMaxMarks: 20,
      examFormulaJson: {
        divisor: 2,
        rounding: 'CEIL',
        passingThreshold: 50,
        confirmedByExamSection: false,
      },
    },
  });

  // Made-up demo accounts with explicit permissions (NO automatic RBAC)
  const demoPass = process.env.SEED_DEMO_PASSWORD || 'DemoPass@2026!';
  const hash = await bcrypt.hash(demoPass, 10);

  const studentUser = await prisma.user.upsert({
    where: { email: 'student1@sahyadri.example' },
    update: {},
    create: {
      email: 'student1@sahyadri.example',
      username: '4SF22CS001',
      passwordHash: hash,
      fullName: 'Aarav Shetty',
      departmentId: cse.id,
    },
  });
  await prisma.student.upsert({
    where: { userId: studentUser.id },
    update: {},
    create: {
      userId: studentUser.id,
      usn: '4SF22CS001',
      departmentId: cse.id,
      specialization: 'CSE',
      semester: 7,
      batchYear: 2022,
      cgpa: 8.65,
      appliedForExam: true,
    },
  });
  await grant(studentUser.id, [
    'DASH_VIEW', 'NOTIFY_VIEW', 'PROJ_VIEW', 'PROJ_GROUP_MANAGE',
    'PROJ_TOPIC_SUBMIT', 'PROJ_DIARY_MANAGE', 'PROJ_DOC_UPLOAD',
    'PROJ_MARKS_VIEW', 'SKILL_VIEW', 'SKILL_PREFERENCE_SUBMIT',
    'SKILL_ALLOCATION_VIEW', 'SKILL_MARKS_VIEW', 'SKILL_CERT_UPLOAD',
  ], cse.id);

  const coordUser = await prisma.user.upsert({
    where: { email: 'coordinator@sahyadri.example' },
    update: {},
    create: {
      email: 'coordinator@sahyadri.example',
      username: 'coord_cse',
      passwordHash: hash,
      fullName: 'Dr. Ramesh Pai',
      departmentId: cse.id,
    },
  });
  await prisma.faculty.upsert({
    where: { userId: coordUser.id },
    update: {},
    create: {
      userId: coordUser.id,
      employeeCode: 'FAC-CSE-01',
      departmentId: cse.id,
      designation: 'Associate Professor',
      maxGroups: 4,
    },
  });
  await grant(coordUser.id, ALL_PERMISSIONS.map((p) => p.code), cse.id);

  console.log('Seed completed cleanly.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
