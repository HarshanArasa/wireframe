'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FolderKanban,
  GraduationCap,
  Wrench,
  FileCheck2,
  Bell,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { apiFetch, AuthUser, getStoredUser, hasPerm } from '@/lib/api';

interface NavItem {
  href: string;
  label: string;
  perm: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/activities', label: 'Activities', perm: 'DASH_VIEW', icon: <LayoutDashboard className="w-4 h-4" /> },
  { href: '/mini-project', label: 'Mini Project', perm: 'PROJ_VIEW', icon: <FolderKanban className="w-4 h-4" /> },
  { href: '/major-project', label: 'Major Project', perm: 'PROJ_VIEW', icon: <FolderKanban className="w-4 h-4" /> },
  { href: '/examination', label: 'Final Examination', perm: 'EXAM_VIEW', icon: <GraduationCap className="w-4 h-4" /> },
  { href: '/skill-lab', label: 'Skill Lab', perm: 'SKILL_VIEW', icon: <Wrench className="w-4 h-4" /> },
  { href: '/reports', label: 'Reports', perm: 'PROJ_FINAL_REPORT_VIEW', icon: <FileCheck2 className="w-4 h-4" /> },
  { href: '/notifications', label: 'Notifications', perm: 'NOTIFY_VIEW', icon: <Bell className="w-4 h-4" /> },
  { href: '/audit-logs', label: 'Audit Logs', perm: 'AUDIT_VIEW', icon: <ShieldCheck className="w-4 h-4" /> },
];

export default function AppShell({ title, children }: { title: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  async function handleLogout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // clear local session even if server unreachable
    }
    localStorage.removeItem('sahyadri_token');
    localStorage.removeItem('sahyadri_user');
    router.push('/login');
  }

  const visibleNav = user ? NAV_ITEMS.filter((item) => hasPerm(user, item.perm)) : NAV_ITEMS;

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform md:static md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
          <div>
            <div className="font-bold text-white tracking-tight">Sahyadri ERP</div>
            <div className="text-[11px] text-slate-400">Projects &amp; Skill Lab</div>
          </div>
          <button className="md:hidden text-slate-300" onClick={() => setOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition ${
                  active ? 'bg-blue-600 text-white font-medium' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <div className="text-xs text-slate-400 px-2 mb-2 truncate">
            {user ? `${user.fullName} (${user.username})` : 'Not signed in'}
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-slate-300 hover:bg-slate-800"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button className="md:hidden text-slate-600" onClick={() => setOpen(true)}>
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
          </div>
          <div className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
            Explicit Permissions: {user?.permissions?.length ?? 0}
          </div>
        </header>

        <main className="p-4 md:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
