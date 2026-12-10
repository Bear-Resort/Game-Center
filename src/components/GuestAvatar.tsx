import { cn } from "@/lib/utils";

const TINTS = [
  { bg: "#ebe4d4", fg: "#5a3a14" },
  { bg: "#dce8f5", fg: "#1e3a5f" },
  { bg: "#dcefe3", fg: "#1e4a32" },
  { bg: "#f5e2dc", fg: "#6b2e22" },
  { bg: "#efe4f5", fg: "#4a2a5f" },
  { bg: "#f5efd8", fg: "#5a4a14" },
] as const;

function tintFor(seed?: string) {
  if (!seed) return TINTS[0];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length]!;
}

/** Simple guest head mark — used until OAuth profiles land. */
export function GuestAvatar({
  className,
  seed,
}: {
  className?: string;
  /** Stable id so lobby heads differ per person. */
  seed?: string;
}) {
  const tint = tintFor(seed);
  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full ring-1 ring-black/10",
        className,
      )}
      style={{ backgroundColor: tint.bg, color: tint.fg }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-[65%]" fill="currentColor">
        <circle cx="12" cy="8.2" r="3.4" />
        <path d="M4.5 19.2c.6-3.6 3.5-5.6 7.5-5.6s6.9 2 7.5 5.6c.1.5-.3 1-.8 1H5.3c-.5 0-.9-.5-.8-1Z" />
      </svg>
    </span>
  );
}
