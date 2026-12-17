import Link from "next/link";
import { Inbox } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Notice } from "@/components/page-header";

export const ErrorNote = ({ error }: { error?: string | null }) =>
  error ? <Notice tone="red">Gagal memuat data: {error}</Notice> : null;

export function LoadingBlocks({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}
    </div>
  );
}

export function EmptyState({
  title, hint, href, action,
}: { title: string; hint?: string; href?: string; action?: string }) {
  return (
    <Card className="flex flex-col items-center gap-2 p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Inbox className="h-6 w-6" /></div>
      <p className="font-medium text-slate-900">{title}</p>
      {hint && <p className="max-w-md text-sm text-slate-500">{hint}</p>}
      {href && action && <Link href={href} className="mt-2 text-sm font-medium text-emerald-600 hover:underline">{action} →</Link>}
    </Card>
  );
}
