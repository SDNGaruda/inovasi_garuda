"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, Paperclip, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export type UploadResult = { fileId: string; name: string; webViewLink: string | null; demo?: boolean };

const MAX = 4 * 1024 * 1024;
const OK = ["application/pdf", "image/jpeg", "image/png"];

/** Unggah PDF/JPG/PNG ke /api/upload-gdrive (diteruskan ke Google Drive oleh server). */
export function FileUpload({
  category, label = "Unggah berkas", compact, onUploaded,
}: {
  category: "surat_izin" | "proposal_program" | "bukti_pelanggaran" | "asesmen_inklusi";
  label?: string; compact?: boolean; onUploaded?: (r: UploadResult) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!OK.includes(file.type)) { setState("error"); setMsg("Hanya PDF, JPG, PNG"); return; }
    if (file.size > MAX) { setState("error"); setMsg("Maksimal 4 MB"); return; }

    setState("busy"); setMsg(file.name);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category);
      const res = await fetch("/api/upload-gdrive", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Gagal mengunggah");
      setState("done"); setMsg(file.name);
      onUploaded?.(json as UploadResult);
    } catch (err) {
      setState("error"); setMsg(err instanceof Error ? err.message : "Gagal mengunggah");
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <input ref={ref} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={onPick} />
      <Button type="button" variant="outline" size="sm" disabled={state === "busy"} onClick={() => ref.current?.click()}>
        {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
        {compact ? "" : label}
        {compact && <span className="sr-only">{label}</span>}
      </Button>
      {state === "done" && <span className="flex min-w-0 items-center gap-1 text-xs text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{msg}</span></span>}
      {state === "error" && <span className="flex min-w-0 items-center gap-1 text-xs text-red-600"><TriangleAlert className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{msg}</span></span>}
    </div>
  );
}
