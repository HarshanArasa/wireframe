'use client';

import React from 'react';
import AppShell from '@/components/AppShell';

export default function ExaminationPage() {
  return (
    <AppShell title="Final Project Examination">
      <div className="mb-4 p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
        Formula note: Reference calculation is <code>(Stages + Publication + Int/Ext Report + Int/Ext Viva) / 2</code> rounded up (pass &ge; 50). Kept configurable until confirmed in writing by the Examination Section.
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[
          { title: 'Examiner Allocations', endpoint: 'POST /examination/allocations', desc: 'Gated on accepted plagiarism report. Internal uses ERP faculty; external uses individual account.' },
          { title: 'Report & Viva Marks', endpoint: 'POST /examination/marks', desc: 'Report marks must be submitted before Viva marks. Stored separately for Internal & External.' },
          { title: 'Result Calculation', endpoint: 'POST /examination/results/:groupId/:studentId', desc: 'Reads configurable divisor, rounding, and passing threshold from WorkflowConfiguration.' },
          { title: 'Repeat Examinations', endpoint: 'RepeatExaminationAttempt', desc: 'Keeps every attempt separately with full history.' },
        ].map((card) => (
          <div key={card.title} className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="font-semibold text-slate-900">{card.title}</h2>
            <p className="text-sm text-slate-600 mt-1">{card.desc}</p>
            <code className="inline-block mt-3 text-xs px-2 py-1 rounded bg-slate-100 text-slate-700">
              {card.endpoint}
            </code>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
