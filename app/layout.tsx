import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sahyadri ERP — Projects & Skill Lab",
  description: "Sahyadri Academic ERP System",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  );
}
