import type { ReactNode } from "react";

/** A minimal browser window around a screenshot (or any viewport content). */
export default function BrowserFrame({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[8px] bg-[#111113] shadow-[0_60px_110px_-40px_rgba(0,0,0,0.95),0_0_0_1px_rgba(236,232,225,0.1)] ${className}`}
    >
      <div className="flex h-7 items-center gap-1.5 border-b border-white/10 bg-white/[0.035] px-3 lg:h-8">
        <span className="size-2 rounded-full bg-[#ff5f57]" />
        <span className="size-2 rounded-full bg-[#febc2e]" />
        <span className="size-2 rounded-full bg-[#28c840]" />
        <span className="mx-auto max-w-[60%] truncate rounded-full bg-white/[0.06] px-3 py-[3px] font-mono text-[0.62rem] text-bone/55">
          {label}
        </span>
        <span className="w-7" />
      </div>
      <div className="relative aspect-[16/10] overflow-hidden">
        {children}
        <span aria-hidden className="frame-glare" />
      </div>
    </div>
  );
}
