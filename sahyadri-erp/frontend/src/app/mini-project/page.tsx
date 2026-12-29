'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function MiniProjectPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/projects?type=MINI')
      .then(setProjects)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="Mini Project Management">
      {error && (
        <div className="mb-4 p-3 rounded-md bg-amber-50 border border-amber-200 text-sm text-amber-800">
          API notice: {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3 mb-6">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 uppercase">Workflow Stage 1</div>
          <div className="text-sm font-semibold mt-1">Team Formation &amp; Freeze</div>
          <p className="text-xs text-slate-500 mt-1">Configurable branch CGPA &amp; min/max members (1–4).</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 uppercase">Workflow Stage 2</div>
          <div className="text-sm font-semibold mt-1">3 Problem Statements &amp; Dual Approval</div>
          <p className="text-xs text-slate-500 mt-1">Duplicate similarity check across current &amp; past years.</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500 uppercase">Final Report</div>
          <div className="text-sm font-semibold mt-1">PDF Only (Max 4 Attempts)</div>
          <p className="text-xs text-slate-500 mt-1">Latest version active; old versions preserved internally.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 mb-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="font-semibold text-slate-900 mb-1">Phase 1 — Synopsis Submission</h2>
          <p className="text-xs text-slate-500 mb-3">Separate section from Presentation PPT.</p>
          <div className="text-xs px-3 py-2 rounded bg-slate-50 border border-dashed border-slate-300 text-slate-600">
            Connected to <code>POST /projects/documents</code> with category <code>SYNOPSIS</code>.
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="font-semibold text-slate-900 mb-1">Phase 1 — Presentation PPT</h2>
          <p className="text-xs text-slate-500 mb-3">Separate section from Synopsis.</p>
          <div className="text-xs px-3 py-2 rounded bg-slate-50 border border-dashed border-slate-300 text-slate-600">
            Connected to <code>POST /projects/documents</code> with category <code>PRESENTATION_PPT</code>.
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="font-semibold text-slate-900 mb-3">Active Mini Projects</h2>
        {loading ? (
          <p className="text-sm text-slate-500">Loading from NestJS API...</p>
        ) : projects.length === 0 ? (
          <p className="text-sm text-slate-500">No Mini Project records found yet. Seed or create via API.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {projects.map((p) => (
              <li key={p.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-slate-900">{p.code} — {p.title}</div>
                  <div className="text-xs text-slate-500">{p.department?.name} · Sem {p.semester}</div>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                  {p._count?.groups ?? 0} groups
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
