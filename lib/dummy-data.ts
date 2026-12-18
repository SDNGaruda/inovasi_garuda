// Data dummy realistis untuk Mode Demo. Deterministik (seed tetap) agar tampilan stabil.

export const SCHOOL_NAME = "UPTD SPF SD Negeri Garuda";
export const TOTAL_STUDENTS = 450;
export const TOTAL_STAFF = 28;
export const TODAY_ATTENDANCE_PCT = 94.6;

export const CLASSES = ["VII-A", "VII-B", "VII-C", "VIII-A", "VIII-B", "VIII-C", "IX-A", "IX-B", "IX-C"] as const;

export type Weights = { academic: number; attendance: number; ekskul: number; discipline: number };
export const DEFAULT_WEIGHTS: Weights = { academic: 40, attendance: 30, ekskul: 20, discipline: 10 };

export type Student = {
  id: string; nisn: string; name: string; className: string; gender: "L" | "P";
  isInclusion: boolean; inclusionType: string; ekskul: string[];
  violationPoints: number; academic: number; attendance: number; ekskulRate: number;
};

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const EKSKUL = [
  { id: "e1", name: "Pramuka",       mentor: "Agus Wibowo, S.Pd",    schedule: "Jumat, 14.00–16.00",  members: 96, rate: 91, color: "emerald" },
  { id: "e2", name: "Paskibra",      mentor: "Serka Hendra",         schedule: "Sabtu, 07.00–09.30",  members: 34, rate: 88, color: "sky" },
  { id: "e3", name: "Futsal",        mentor: "Doni Prasetyo, S.Pd",  schedule: "Rabu, 15.00–17.00",   members: 42, rate: 84, color: "amber" },
  { id: "e4", name: "Basket",        mentor: "Doni Prasetyo, S.Pd",  schedule: "Kamis, 15.00–17.00",  members: 28, rate: 79, color: "amber" },
  { id: "e5", name: "Robotik",       mentor: "Rizal Fauzi, S.T.",    schedule: "Selasa, 14.30–16.30", members: 24, rate: 93, color: "violet" },
  { id: "e6", name: "Seni Tari",     mentor: "Dewi Anggraini, S.Sn", schedule: "Senin, 14.30–16.00",  members: 31, rate: 86, color: "violet" },
  { id: "e7", name: "Paduan Suara",  mentor: "Maya Lestari, S.Pd",   schedule: "Rabu, 14.00–15.30",   members: 38, rate: 82, color: "sky" },
  { id: "e8", name: "English Club",  mentor: "Ratna Dewi, S.Pd",     schedule: "Kamis, 14.00–15.30",  members: 27, rate: 89, color: "emerald" },
] as const;

const MALE = ["Ahmad", "Budi", "Dimas", "Eko", "Fajar", "Galih", "Hafiz", "Ilham", "Joko", "Kevin", "Luthfi", "Muhammad", "Naufal", "Rafi", "Reza", "Satria", "Teguh", "Yoga"];
const FEMALE = ["Aisyah", "Bunga", "Citra", "Dewi", "Eka", "Fitri", "Gita", "Hana", "Indah", "Jasmine", "Kirana", "Lestari", "Maya", "Nadia", "Putri", "Rani", "Salsabila", "Tiara"];
const LAST = ["Pratama", "Saputra", "Wijaya", "Santoso", "Hidayat", "Nugroho", "Kurniawan", "Ramadhan", "Permata", "Lestari", "Utami", "Wulandari", "Setiawan", "Firmansyah", "Anggraini", "Maharani"];
const INCLUSION = ["ADHD", "Disleksia", "Autisme (ASD)", "Slow Learner", "Low Vision"];

const clamp = (n: number, a = 0, b = 100) => Math.min(b, Math.max(a, n));

function build(): Student[] {
  const rand = mulberry32(20261215);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const out: Student[] = [];
  CLASSES.forEach((cls, ci) => {
    for (let i = 0; i < 12; i++) {
      const gender = rand() < 0.5 ? "L" : "P";
      const isInclusion = rand() < 0.08;
      const n = rand() < 0.78 ? (rand() < 0.25 ? 2 : 1) : 0;
      const ekskul = Array.from(new Set(Array.from({ length: n }, () => pick(EKSKUL).name)));
      out.push({
        id: `s-${ci}-${i}`,
        nisn: String(3140000000 + ci * 100 + i),
        name: `${pick(gender === "L" ? MALE : FEMALE)} ${pick(LAST)}`,
        className: cls, gender, isInclusion,
        inclusionType: isInclusion ? pick(INCLUSION) : "Reguler",
        ekskul,
        violationPoints: rand() < 0.27 ? Math.floor(rand() * 38) + 2 : 0,
        academic: Math.round(clamp(68 + rand() * 27 - (isInclusion ? 3 : 0)) * 10) / 10,
        attendance: Math.round(clamp(84 + rand() * 16) * 10) / 10,
        ekskulRate: ekskul.length ? Math.round(clamp(58 + rand() * 42) * 10) / 10 : 0,
      });
    }
  });
  return out;
}

export const STUDENTS: Student[] = build();

export const discipline = (s: Student) => Math.max(100 - s.violationPoints, 0);

/** Sama persis dengan view SQL student_performance_index (dinormalisasi terhadap total bobot). */
export function performanceIndex(s: Student, w: Weights = DEFAULT_WEIGHTS) {
  const total = w.academic + w.attendance + w.ekskul + w.discipline || 1;
  const v = (s.academic * w.academic + s.attendance * w.attendance + s.ekskulRate * w.ekskul + discipline(s) * w.discipline) / total;
  return Math.round(v * 10) / 10;
}

export const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export const SUBJECTS = ["Matematika", "Bahasa Indonesia", "Bahasa Inggris", "IPA", "IPS", "PJOK", "Informatika", "PPKn"];

export const PROGRAMS = [
  { id: "p1", title: "Pekan Literasi & Bulan Bahasa", description: "Lomba pidato, cerpen, dan pameran perpustakaan sekolah.", start: "2026-10-12", end: "2026-10-30", status: "Selesai", progress: 100 },
  { id: "p2", title: "Asesmen Sumatif Akhir Semester Ganjil", description: "Pelaksanaan ujian akhir semester untuk kelas VII–IX.", start: "2026-12-07", end: "2026-12-19", status: "Berjalan", progress: 65 },
  { id: "p3", title: "Study Tour Kelas VIII ke Yogyakarta", description: "Kunjungan edukatif ke museum dan pusat budaya.", start: "2027-02-08", end: "2027-02-11", status: "Direncanakan", progress: 20 },
  { id: "p4", title: "Program Sekolah Sehat & Cek Kesehatan", description: "Pemeriksaan gigi, mata, dan gizi bekerja sama dengan Puskesmas.", start: "2026-11-03", end: "2026-12-12", status: "Berjalan", progress: 80 },
  { id: "p5", title: "Bimbingan Persiapan Asesmen Kelas IX", description: "Pendalaman materi Matematika, IPA, dan Bahasa Indonesia.", start: "2027-01-11", end: "2027-03-26", status: "Direncanakan", progress: 10 },
  { id: "p6", title: "Gerakan Sekolah Hijau", description: "Bank sampah, penghijauan, dan kantin sehat.", start: "2026-08-03", end: "2026-11-27", status: "Selesai", progress: 100 },
] as const;

export const VIOLATIONS = [
  { id: "v1", student: STUDENTS[3].name,  cls: STUDENTS[3].className,  date: "2026-12-10", type: "Terlambat berulang",         points: 5,  action: "Pembinaan lisan & surat pernyataan" },
  { id: "v2", student: STUDENTS[17].name, cls: STUDENTS[17].className, date: "2026-12-08", type: "Atribut tidak lengkap",       points: 3,  action: "Teguran & pembinaan" },
  { id: "v3", student: STUDENTS[29].name, cls: STUDENTS[29].className, date: "2026-12-04", type: "Perundungan verbal",          points: 20, action: "Mediasi & pemanggilan orang tua" },
  { id: "v4", student: STUDENTS[44].name, cls: STUDENTS[44].className, date: "2026-11-27", type: "Membolos jam pelajaran",      points: 10, action: "Konseling BK" },
  { id: "v5", student: STUDENTS[61].name, cls: STUDENTS[61].className, date: "2026-11-20", type: "Membawa gawai saat ujian",    points: 15, action: "Pembinaan & sanksi akademik" },
] as const;

export const INCLUSION_NOTES: Record<string, { diagnosis: string; ppi: string }> = {
  "Disleksia":     { diagnosis: "Kesulitan membaca & mengeja; hasil asesmen psikolog terlampir.", ppi: "Waktu tambahan 25%, materi dalam huruf besar, tes lisan alternatif." },
  "ADHD":          { diagnosis: "Rentang atensi pendek; observasi kelas dan asesmen terlampir.", ppi: "Duduk dekat guru, tugas dipecah per tahap, jeda gerak terjadwal." },
  "Autisme (ASD)": { diagnosis: "Hambatan interaksi sosial; sensitivitas sensorik.",             ppi: "Jadwal visual, ruang tenang, GPK pendamping saat kegiatan kelompok." },
  "Slow Learner":  { diagnosis: "Kecepatan belajar di bawah rata-rata; IQ batas bawah.",          ppi: "Kurikulum disederhanakan, pengulangan materi, penilaian proses." },
  "Low Vision":    { diagnosis: "Penurunan ketajaman visual; rekomendasi dokter mata terlampir.", ppi: "Materi diperbesar, posisi duduk depan, alat bantu optik." },
};

export const DEMO_USERS = [
  { id: "u1", name: "Dra. Hj. Sulastri, M.Pd", nip: "196803121993032004", role: "admin" as const },
  { id: "u2", name: "Budi Santoso, S.Pd",      nip: "198407152010011012", role: "guru" as const },
  { id: "u3", name: "Rina Marlina, S.Psi",     nip: "198910222014022003", role: "bk_inklusi" as const },
  { id: "u4", name: "Agus Wibowo, S.Pd",       nip: "198106302008011009", role: "pembina_ekskul" as const },
  { id: "u5", name: "Wali Murid — Aisyah",     nip: "3140000104",         role: "siswa_ortu" as const },
];

/** Siswa yang dipakai untuk tampilan siswa_ortu (demo). */
export const OWN_STUDENT: Student = STUDENTS.find((s) => s.className === "VIII-A" && !s.isInclusion) ?? STUDENTS[40];
