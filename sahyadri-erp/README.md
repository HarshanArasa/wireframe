# Sahyadri ERP — Mini Project, Major Project, Final Examination & Skill Lab

Full-stack academic ERP built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **NestJS (REST API, Swagger, TypeScript)**, and **MySQL + Prisma ORM**.

## Architecture

```text
sahyadri-erp/
├── frontend/          # Next.js App Router + Tailwind CSS + Lucide icons
├── backend/           # NestJS REST API + Prisma ORM + MySQL
├── docker-compose.yml # Local MySQL 8.0 service
└── README.md
```

## Key Design Principles

1. **Explicit Permission-Based Authorization (No Automatic RBAC):**
   Permissions (`PROJ_*`, `EXAM_*`, `SKILL_*`, common) are explicitly granted/revoked per user in `user_permissions`. Designation or department alone grants zero privileges.
2. **Record-Level Server-Side Authorization:**
   Every protected NestJS endpoint validates authentication, explicit permission, ownership/group membership, guide/examiner allocation, department scope, academic year, and freeze status.
3. **Independent Mini & Major Project Records with Continuity:**
   Major Projects store `previousProjectId`, `previousGroupId`, `previousGuideId`, and `previousTopicId` references when students opt to continue from a Mini Project.
4. **Configurable Academic Rules (No Hardcoded Policies):**
   Branch CGPA thresholds, min/max group sizes, stage mark headings/maximums, result formulas/rounding, passing threshold, and Skill Lab allocation policies live in `workflow_configurations` and `examination_mark_components`.
5. **No Payments or Plagiarism Fines:**
   Plagiarism verification tracks attempts, similarity %, reports, and accept/reject decisions without fees or fines.
6. **Versioned Secure Document Storage:**
   Final PDF reports enforce the 4-attempt limit, keep every previous version internally, and mark the latest upload active.

## Quick Start

### 1. Start MySQL
```bash
docker compose up -d mysql
```

### 2. Backend (NestJS + Prisma)
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm run start:dev
```
Swagger docs: `http://localhost:4000/api/docs`

### 3. Frontend (Next.js)
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
App URL: `http://localhost:3000`
