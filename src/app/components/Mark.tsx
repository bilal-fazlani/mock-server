import { cn } from "@/lib/utils";

export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      data-slot="mark"
      className={cn("block size-[22px] flex-none text-ink", className)}
    >
      <path
        data-part="tab"
        d="M4 10.5V7a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v3.5"
        className="fill-manila stroke-current stroke-2 [stroke-linejoin:round]"
      />
      <rect x="3" y="10" width="26" height="17.5" rx="2.2" className="fill-card stroke-current stroke-2" />
      <path data-part="rule" pathLength={1} d="M4 15.5h24" className="fill-none stroke-red stroke-2" />
      <path
        data-part="lines"
        pathLength={1}
        d="M7.5 19.8h17M7.5 23.6h11"
        className="fill-none stroke-rule stroke-[1.7] [stroke-linecap:round]"
      />
    </svg>
  );
}
