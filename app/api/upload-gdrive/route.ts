import { NextResponse } from "next/server";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { getSessionRole } from "@/lib/supabase/server";
import { CATEGORIES, getDrive, getFolderId, isCategory } from "@/lib/gdrive";

export const runtime = "nodejs";       // googleapis butuh Node runtime
export const maxDuration = 30;

// Vercel membatasi body request serverless ±4,5 MB → batasi file di 4 MB.
const MAX_BYTES = 4 * 1024 * 1024;

const TYPES: Record<string, { ext: string; magic: number[] }> = {
  "application/pdf": { ext: "pdf", magic: [0x25, 0x50, 0x44, 0x46] },          // %PDF
  "image/jpeg": { ext: "jpg", magic: [0xff, 0xd8, 0xff] },
  "image/png": { ext: "png", magic: [0x89, 0x50, 0x4e, 0x47] },
};

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  // 1) Form data
  let form: FormData;
  try { form = await req.formData(); } catch { return fail("Request tidak valid", 400); }

  const file = form.get("file");
  const category = form.get("category");
  if (!(file instanceof File)) return fail("File tidak ditemukan", 400);
  if (!isCategory(category)) return fail("Kategori tidak valid", 400);

  // 2) Validasi ukuran & tipe (cek tipe deklarasi + magic bytes isi file)
  if (file.size === 0) return fail("File kosong", 400);
  if (file.size > MAX_BYTES) return fail("Ukuran file maksimal 4 MB", 413);
  const type = TYPES[file.type];
  if (!type) return fail("Hanya PDF, JPG, atau PNG yang diizinkan", 415);
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!type.magic.every((b, i) => buffer[i] === b)) return fail("Isi file tidak sesuai tipenya", 415);

  // 3) Mode demo → simulasi tanpa Google
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    return NextResponse.json({
      demo: true,
      fileId: `demo-${randomUUID()}`,
      name: file.name,
      category,
      webViewLink: null,
    });
  }

  // 4) Autentikasi + otorisasi role per kategori
  const session = await getSessionRole();
  if (!session) return fail("Belum login", 401);
  if (!CATEGORIES[category].roles.includes(session.role)) return fail("Tidak punya akses", 403);

  // 5) Upload ke Google Drive
  try {
    const drive = getDrive();
    const safeBase = file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .trim()
      .slice(0, 60) || "dokumen";
    const stamp = new Date().toISOString().slice(0, 10);
    const name = `${stamp}_${safeBase}_${randomUUID().slice(0, 8)}.${type.ext}`;

    const res = await drive.files.create({
      requestBody: {
        name,
        parents: [getFolderId(category)],
        description: `Diunggah oleh ${session.id} (${category})`,
      },
      media: { mimeType: file.type, body: Readable.from(buffer) },
      fields: "id, name, webViewLink",
      supportsAllDrives: true,
    });

    // File TIDAK dibuat publik. Akses lewat /api/gdrive-file/[id] (dicek per role).
    return NextResponse.json({
      fileId: res.data.id,
      name: res.data.name,
      category,
      webViewLink: res.data.webViewLink ?? null,
    });
  } catch (err) {
    console.error("[upload-gdrive]", err instanceof Error ? err.message : err);
    return fail("Gagal mengunggah ke Google Drive", 502);
  }
}
