import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RoleProvider } from "@/components/role-provider";

export const metadata: Metadata = {
  title: "SIM Sekolah Terpadu",
  description: "Sistem Informasi Manajemen Sekolah: absensi, nilai, ekskul, pelanggaran, dan siswa inklusi.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="font-sans">
        <RoleProvider>{children}</RoleProvider>
      </body>
    </html>
  );
}
