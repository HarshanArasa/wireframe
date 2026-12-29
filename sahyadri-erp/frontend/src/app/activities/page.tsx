'use client';

import React from 'react';
import Link from 'next/link';
import { FolderKanban, Layers, Wrench, ArrowRight } from 'lucide-react';
import AppShell from '@/components/AppShell';

const ACTIVITIES = [
  {
    href: '/mini-project',
    title: 'Mini Project',
    icon: <FolderKanban className="w-6 h-6 text-blue-600" />,
    description:
      'Team formation, branch eligibility, faculty preferences, 3 problem statements, separate Synopsis & PPT uploads, Phase 1/2 evaluations, and 4-attempt PDF final report.',
  },
  {
    href: '/major-project',
    title: 'Major Project',
    icon: <Layers className="w-6 h-6 text-emerald-600" />,
    description:
      'Continue previous Mini Project team, guide, or topic (Option A) or start fresh (Option B). Includes diary, reviews, publications, plagiarism check, and final exam.',
  },
  {
    href: '/skill-lab',
    title: 'Skill Lab',
    icon: <Wrench className="w-6 h-6 text-amber-600" />,
    description:
      'Course selection, provider details, ordered preferences, seat-capped allocation, attendance, marks (grade-card filter), certificate verification, and freeze/unfreeze.',
  },
];

export default function ActivitiesPage() {
  return (
    <AppShell title="Academic Activity Selection">
      <div className="mb-6">
        <p className="text-sm text-slate-600">
          Select an academic activity to open its workflow dashboard. Access to actions is enforced on the NestJS API via your explicit user permissions.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {ACTIVITIES.map((act) => (
          <Link
            key={act.href}
            href={act.href}
            className="group bg-white border border-slate-200 rounded-xl p-6 hover:border-blue-400 hover:shadow-sm transition flex flex-col"
          >
            <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center mb-4">
              {act.icon}
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-2">{act.title}</h2>
            <p className="text-sm text-slate-600 flex-1 leading-relaxed">{act.description}</p>
            <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 group-hover:gap-2 transition-all">
              Open Dashboard <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
