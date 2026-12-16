// Hanya diimpor dari API Route (server). Jangan impor dari komponen klien.
import { google } from "googleapis";

export type UploadCategory =
  | "surat_izin"
  | "proposal_program"
  | "bukti_pelanggaran"
  | "asesmen_inklusi";

/** Env var folder + role yang boleh mengunggah/melihat tiap kategori. */
export const CATEGORIES: Record<
  UploadCategory,
  { folderEnv: string; roles: string[] }
> = {
  surat_izin: { folderEnv: "GDRIVE_FOLDER_SURAT_IZIN", roles: ["admin", "guru"] },
  proposal_program: { folderEnv: "GDRIVE_FOLDER_PROGRAM", roles: ["admin", "guru", "pembina_ekskul"] },
  bukti_pelanggaran: { folderEnv: "GDRIVE_FOLDER_PELANGGARAN", roles: ["admin", "bk_inklusi"] },
  asesmen_inklusi: { folderEnv: "GDRIVE_FOLDER_INKLUSI", roles: ["admin", "bk_inklusi"] },
};

export function isCategory(v: unknown): v is UploadCategory {
  return typeof v === "string" && v in CATEGORIES;
}

export function getFolderId(cat: UploadCategory): string {
  const id = process.env[CATEGORIES[cat].folderEnv];
  if (!id) throw new Error(`Env ${CATEGORIES[cat].folderEnv} belum diisi`);
  return id;
}

export function getDrive() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !key) throw new Error("Google Service Account belum dikonfigurasi");
  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  return google.drive({ version: "v3", auth });
}
