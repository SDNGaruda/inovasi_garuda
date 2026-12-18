/** Parser CSV kecil: mendukung tanda kutip, BOM, dan pemisah koma atau titik koma (Excel Indonesia). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\ufeff/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows.map((r) => r.map((x) => x.trim()));
}

export type StudentCsvRow = {
  nisn: string; full_name: string; class_name: string; gender: "L" | "P";
  parent_contact: string | null; inclusion?: string | null;
};

const HEADERS: Record<string, string> = {
  nisn: "nisn",
  nama: "name", nama_lengkap: "name", nama_siswa: "name", full_name: "name", name: "name",
  kelas: "class", class: "class",
  jk: "gender", jenis_kelamin: "gender", gender: "gender", l_p: "gender",
  kontak: "contact", kontak_ortu: "contact", hp_ortu: "contact", parent_contact: "contact", no_hp: "contact",
  inklusi: "inclusion", jenis_inklusi: "inclusion",
};

export type StudentParseResult = { rows: StudentCsvRow[]; hasInclusion: boolean; errors: string[]; warnings: string[] };

export function parseStudentsCsv(text: string): StudentParseResult {
  return parseStudentsTable(parseCsv(text));
}

/** Ubah sel Excel (string/angka/tanggal/kosong) menjadi teks rapi. */
export function cellToString(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

/** Validasi tabel (baris pertama = judul kolom). Dipakai oleh impor CSV dan Excel. */
export function parseStudentsTable(table: string[][]): StudentParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (table.length < 2) return { rows: [], hasInclusion: false, errors: ["File kosong atau hanya berisi judul kolom."], warnings };

  const keys = table[0].map((h) => HEADERS[h.toLowerCase().replace(/[^a-z_ ]/g, "").trim().replace(/\s+/g, "_")] ?? "");
  for (const need of ["nisn", "name", "class", "gender"]) {
    if (!keys.includes(need)) errors.push(`Kolom wajib tidak ditemukan: ${{ nisn: "nisn", name: "nama", class: "kelas", gender: "jk" }[need]}`);
  }
  if (errors.length) return { rows: [], hasInclusion: false, errors, warnings };

  const idx = (k: string) => keys.indexOf(k);
  const hasInclusion = keys.includes("inclusion");
  const rows: StudentCsvRow[] = [];
  const seen = new Set<string>();

  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    const nisn = (r[idx("nisn")] ?? "").trim();
    const name = (r[idx("name")] ?? "").trim();
    const cls = (r[idx("class")] ?? "").trim();
    const g = (r[idx("gender")] ?? "").trim().toLowerCase();
    const gender = g.startsWith("l") ? "L" : g.startsWith("p") ? "P" : null;

    if (!nisn || !name || !cls) { errors.push(`Baris ${line}: NISN, nama, dan kelas wajib diisi.`); return; }
    if (!gender) { errors.push(`Baris ${line}: jenis kelamin harus L atau P (ditemukan "${r[idx("gender")] ?? ""}").`); return; }
    if (seen.has(nisn)) { errors.push(`Baris ${line}: NISN ${nisn} ganda di dalam file.`); return; }
    seen.add(nisn);
    rows.push({
      nisn, full_name: name, class_name: cls, gender,
      parent_contact: idx("contact") >= 0 ? (r[idx("contact")] || null) : null,
      inclusion: hasInclusion ? (r[idx("inclusion")] || null) : undefined,
    });
  });
  // NISN biasanya 10 digit; kurang dari itu sering berarti angka 0 di depan hilang (Excel mengubah NISN jadi angka).
  const short = rows.filter((r) => /^\d+$/.test(r.nisn) && r.nisn.length < 10).length;
  if (short > 0) warnings.push(`${short} NISN kurang dari 10 digit. Jika angka 0 di depan hilang, ubah kolom NISN menjadi format Teks lalu isi ulang.`);
  return { rows, hasInclusion, errors, warnings };
}
