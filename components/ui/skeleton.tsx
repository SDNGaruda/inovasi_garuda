import { cn } from "@/lib/utils";

export const Skeleton = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("animate-pulse rounded-lg bg-slate-200/70", className)} {...p} />
);

export const ProgressBar = ({ value, className, barClass = "bg-emerald-500" }: { value: number; className?: string; barClass?: string }) => (
  <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-slate-100", className)}>
    <div className={cn("h-full rounded-full transition-all", barClass)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);
