import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getSessionRole } from "@/lib/supabase/server";
import { CATEGORIES, getDrive, getFolderId, isCategory } from "@/lib/gdrive";

export const runtime = "nodejs";

/**
 * Proxy unduh/lihat file Drive: GET /api/gdrive-file/<fileId>?cat=asesmen_inklusi
 * File di Drive bersifat privat (hanya service account), jadi akses dicek per role di sini.
 * File juga harus berada di folder kategori yang diminta (mencegah membaca file lain).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cat = new URL(req.url).searchParams.get("cat");

  if (!/^[\w-]{10,100}$/.test(id) || !isCategory(cat)) {
    return NextResponse.json({ error: "Permintaan tidak valid" }, { status: 400 });
  }
  const session = await getSessionRole();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });
  if (!CATEGORIES[cat].roles.includes(session.role)) {
    return NextResponse.json({ error: "Tidak punya akses" }, { status: 403 });
  }

  try {
    const drive = getDrive();
    const meta = await drive.files.get({ fileId: id, fields: "name, mimeType, parents", supportsAllDrives: true });
    if (!meta.data.parents?.includes(getFolderId(cat))) {
      return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
    }
    const media = await drive.files.get(
      { fileId: id, alt: "media", supportsAllDrives: true },
      { responseType: "stream" }
    );
    const safeName = encodeURIComponent(meta.data.name ?? "dokumen");
    return new Response(Readable.toWeb(media.data as Readable) as ReadableStream, {
      headers: {
        "Content-Type": meta.data.mimeType ?? "application/octet-stream",
        "Content-Disposition": `inline; filename*=UTF-8''${safeName}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[gdrive-file]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }
}
