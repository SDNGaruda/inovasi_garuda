import {
  LayoutDashboard, ClipboardCheck, UserCheck, GraduationCap, CalendarRange,
  Trophy, ShieldAlert, HeartHandshake, Settings, type LucideIcon,
} from "lucide-react";

export type Role = "admin" | "guru" | "bk_inklusi" | "pembina_ekskul" | "siswa_ortu";

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin / Kepala Sekolah",
  guru: "Guru",
  bk_inklusi: "Guru BK & GPK",
  pembina_ekskul: "Pembina Ekskul",
  siswa_ortu: "Siswa / Orang Tua",
};

export type NavItem = { href: string; label: string; icon: LucideIcon; roles: Role[] };

const ALL: Role[] = ["admin", "guru", "bk_inklusi", "pembina_ekskul", "siswa_ortu"];

/** Urutan menu sesuai brief. Presensi Guru tepat di bawah Absensi Siswa, hanya admin & guru. */
export const NAV: NavItem[] = [
  { href: "/dashboard",     label: "Dashboard",                   icon: LayoutDashboard, roles: ALL },
  { href: "/absensi",       label: "Absensi Siswa",               icon: ClipboardCheck,  roles: ["admin", "guru", "siswa_ortu"] },
  { href: "/presensi-guru", label: "Presensi Guru",               icon: UserCheck,       roles: ["admin", "guru"] },
  { href: "/nilai",         label: "Daftar Nilai",                icon: GraduationCap,   roles: ["admin", "guru", "siswa_ortu"] },
  { href: "/program",       label: "Program Sekolah",             icon: CalendarRange,   roles: ["admin", "guru", "bk_inklusi", "pembina_ekskul"] },
  { href: "/ekskul",        label: "Kegiatan Ekskul",             icon: Trophy,          roles: ["admin", "guru", "pembina_ekskul"] },
  { href: "/pelanggaran",   label: "Tindak Pelanggaran",          icon: ShieldAlert,     roles: ["admin", "bk_inklusi"] },
  { href: "/inklusi",       label: "Siswa Inklusi",               icon: HeartHandshake,  roles: ["admin", "bk_inklusi"] },
  { href: "/pengaturan",    label: "Pengaturan & Manajemen User", icon: Settings,        roles: ["admin"] },
];

export const navFor = (role: Role) => NAV.filter((n) => n.roles.includes(role));

export const canAccess = (pathname: string, role: Role) => {
  const item = NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
  return item ? item.roles.includes(role) : true;
};
