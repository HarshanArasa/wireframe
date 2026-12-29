import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sahyadri ERP — Projects, Examination & Skill Lab',
  description: 'Academic ERP for Mini Project, Major Project, Final Examination, and Skill Lab',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
