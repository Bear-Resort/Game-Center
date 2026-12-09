import { cn } from "@/lib/utils";

/** Simple guest head mark — used until OAuth profiles land. */
export function GuestAvatar({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#ebe4d4] text-[#5a3a14] ring-1 ring-black/10",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-[65%]" fill="currentColor">
        <circle cx="12" cy="8.2" r="3.4" />
        <path d="M4.5 19.2c.6-3.6 3.5-5.6 7.5-5.6s6.9 2 7.5 5.6c.1.5-.3 1-.8 1H5.3c-.5 0-.9-.5-.8-1Z" />
      </svg>
    </span>
  );
}
