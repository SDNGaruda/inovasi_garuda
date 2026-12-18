import Image from "next/image";

/** Logo Si Pantas. `height` dalam piksel; lebar mengikuti rasio asli (≈0,70). */
export function Logo({ height = 36, className }: { height?: number; className?: string }) {
  return (
    <Image src="/logo.png" alt="Logo Si Pantas" width={Math.round(height * 0.696)} height={height} priority className={className} />
  );
}
