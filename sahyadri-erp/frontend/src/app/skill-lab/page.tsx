'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function SkillLabPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/skill-lab/courses')
      .then(setCourses)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <AppShell title="Skill Lab Management">
      {error && (
        <div className="mb-4 p-3 rounded-md bg-amber-50 border border-amber-200 text-sm text-amber-800">
          API notice: {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">Skill Lab Courses</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Seat-capped allocations, attendance, marks (0–100 with configurable grade-card threshold), certificate verification, and freeze/unfreeze audit trail.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No Skill Lab courses loaded yet.
                  </td>
                </tr>
              ) : (
                courses.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium">{c.code}</td>
                    <td className="px-4 py-3">{c.name} ({c.degree})</td>
                    <td className="px-4 py-3">{c.provider?.name}</td>
                    <td className="px-4 py-3">{c._count?.allocations ?? 0} / {c.maxSeats}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${c.isFrozen ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {c.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
