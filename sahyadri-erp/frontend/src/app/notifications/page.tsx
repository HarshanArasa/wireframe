'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function NotificationsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/notifications')
      .then(setItems)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <AppShell title="Notifications">
      {error && <div className="mb-4 p-3 rounded bg-amber-50 text-sm text-amber-800">{error}</div>}
      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No notifications.</div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="p-4">
              <div className="font-medium text-sm text-slate-900">{n.title}</div>
              <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
