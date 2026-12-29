'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function MajorProjectPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/projects?type=MAJOR')
      .then(setProjects)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <AppShell title="Major Project Management">
      {error && (
        <div className="mb-4 p-3 rounded-md bg-amber-50 border border-amber-200 text-sm text-amber-800">
          API notice: {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3 mb-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-emerald-700 uppercase">Step 1 · Team Selection</div>
          <h3 className="font-semibold text-slate-900 mt-1">Option A: Continue Mini Team</h3>
          <p className="text-xs text-slate-500 mt-1">Links <code>previousGroupId</code> while keeping records independent.</p>
          <h3 className="font-semibold text-slate-900 mt-3">Option B: New Team</h3>
          <p className="text-xs text-slate-500 mt-1">Applies Major Project branch eligibility rules.</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-emerald-700 uppercase">Step 2 · Guide Selection</div>
          <h3 className="font-semibold text-slate-900 mt-1">Continue Previous or Switch</h3>
          <p className="text-xs text-slate-500 mt-1">Separate allocation history managed by Coordinator.</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-emerald-700 uppercase">Step 3 · Topic Selection</div>
          <h3 className="font-semibold text-slate-900 mt-1">Continue Mini Topic or New</h3>
          <p className="text-xs text-slate-500 mt-1">Requires Guide &amp; Coordinator approval (no auto-approval).</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="font-semibold text-slate-900 mb-2">Major Projects</h2>
        <p className="text-xs text-slate-500 mb-4">
          Includes configurable stages, weekly diary, reviews, publications, document versions, and plagiarism verification (no fees/fines).
        </p>
        {projects.length === 0 ? (
          <p className="text-sm text-slate-500">No Major Project records found yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {projects.map((p) => (
              <li key={p.id} className="py-3 text-sm flex justify-between">
                <span>{p.code} — {p.title}</span>
                <span className="text-xs text-slate-500">{p._count?.groups ?? 0} groups</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
