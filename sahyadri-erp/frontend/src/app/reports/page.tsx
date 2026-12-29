'use client';

import React from 'react';
import AppShell from '@/components/AppShell';

export default function ReportsPage() {
  return (
    <AppShell title="Reports & Exports">
      <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-600">
        HOD and Coordinator view-only reports scoped by department and explicit permissions (<code>PROJ_FINAL_REPORT_VIEW</code>, <code>EXAM_FINAL_REPORT_VIEW</code>, <code>SKILL_REPORT_VIEW</code>). Export requires separate export permission.
      </div>
    </AppShell>
  );
}
