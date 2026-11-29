import Image from "next/image";
import { cn } from "@/components/ui";

/** Nexarrow mark, sourced from nexarrow.eu. */
export function NexarrowMark({ className }) {
  return (
    <svg viewBox="0 0 400 403" className={cn("size-9 shrink-0", className)} aria-hidden="true">
      <polygon
        fill="var(--lime)"
        points="395,201.5 383.2,268.2 349.4,326.8 297.5,370.4 233.9,393.5 166.1,393.5 102.5,370.4 50.6,326.8 16.8,268.2 5,201.5 16.8,134.8 50.6,76.2 102.5,32.6 166.1,9.5 233.9,9.5 297.5,32.6 349.4,76.2 383.2,134.8"
      />
      <path
        fill="var(--lime-ink)"
        d="M264.4 268.1L275.3 257.2L271.1 252.4C252 230.7 252.5 193.7 272.4 154.1L275.9 147.3L265.1 136.6L254.3 125.9L245.4 130.3C207.4 149.4 169.9 149.3 148.7 130.1L144.9 126.6L133.7 137.8L122.6 148.9L125 151.6C139.2 166.8 174.6 179 197.4 176.6L203.5 175.9L163.5 215.9L123.5 256L134.8 267.2L146 278.5L186 238.5L226.1 198.5L225.4 205C223.8 222.3 229.4 245.7 239.4 262.2C243.3 268.8 251.5 279 252.8 279C253.2 279 258.4 274.1 264.4 268.1Z"
      />
    </svg>
  );
}

export function NexarrowWordmark({ className, invert = false }) {
  return (
    <span className={cn("relative inline-flex", className)}>
      <Image
        src="/brand/wordmark-ink.png"
        alt="Nexarrow"
        width={1530}
        height={213}
        priority
        className={cn("h-auto w-full", invert ? "hidden" : "dark:hidden")}
      />
      <Image
        src="/brand/wordmark-white.png"
        alt="Nexarrow"
        width={1530}
        height={213}
        priority
        className={cn("h-auto w-full", invert ? "block" : "hidden dark:block")}
      />
    </span>
  );
}

export function Logo({ subtitle = "Remit Desk", className }) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <NexarrowMark />
      <span className="flex min-w-0 flex-col gap-1">
        <NexarrowWordmark className="w-[92px]" />
        <span className="text-[12px] leading-none text-muted">{subtitle}</span>
      </span>
    </span>
  );
}
