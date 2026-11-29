// Small presentational building blocks. No hooks here, so both Server and
// Client Components can use them.
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Triangle } from "lucide-react";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge our custom tokens so later classes win cleanly.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: { "font-family": [{ font: ["display", "sans"] }] },
  },
});

export function cn(...parts) {
  return twMerge(parts.filter(Boolean).join(" "));
}

export function Card({ className, children, ...props }) {
  return (
    <section
      className={cn("card rounded-[24px] bg-card p-5 transition-colors", className)}
      {...props}
    >
      {children}
    </section>
  );
}

/* ───────── PDF-style building blocks ───────── */

const tileTones = {
  mint: "bg-tile-mint text-tile-mint-fg",
  lavender: "bg-tile-lavender text-tile-lavender-fg",
  peach: "bg-tile-peach text-tile-peach-fg",
  blue: "bg-tile-blue text-tile-blue-fg",
  rose: "bg-tile-rose text-tile-rose-fg",
  lime: "bg-tile-lime text-tile-lime-fg",
  ink: "bg-ink text-lime",
  white: "bg-surface-2 text-ink",
};

const tileSizes = {
  sm: { box: "size-9 rounded-xl", icon: 17 },
  md: { box: "size-11 rounded-[14px]", icon: 20 },
  lg: { box: "size-14 rounded-[18px]", icon: 24 },
};

/** Soft pastel square with a lucide icon, as in the roadmap PDF. */
export function IconTile({ icon: Icon, tone = "mint", size = "md", className }) {
  const s = tileSizes[size];
  return (
    <span className={cn("grid shrink-0 place-items-center", s.box, tileTones[tone], className)}>
      <Icon size={s.icon} strokeWidth={1.7} aria-hidden />
    </span>
  );
}

/** Small grey pill with an icon that sits above a section title. */
export function Eyebrow({ icon: Icon, children, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-surface-3 px-2.5 py-1 text-[12px] leading-none text-ink-soft",
        className,
      )}
    >
      {Icon ? <Icon size={13} strokeWidth={1.8} aria-hidden /> : null}
      {children}
    </span>
  );
}

/**
 * Section heading in the PDF style: an eyebrow chip, then a two-tone title
 * (ink first part, grey second part), with controls on the right.
 */
export function SectionTitle({ eyebrow, eyebrowIcon, title, muted, hint, action, className, size = "md" }) {
  return (
    <div className={cn("mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <Eyebrow icon={eyebrowIcon} className="mb-3">
            {eyebrow}
          </Eyebrow>
        ) : null}
        <h2
          className={cn(
            "font-display leading-[1.08] tracking-[-0.02em] text-ink",
            size === "lg" ? "text-[30px] sm:text-[36px]" : "text-[24px] sm:text-[28px]",
          )}
        >
          {title}
          {muted ? <span className="block text-muted">{muted}</span> : null}
        </h2>
        {hint ? <p className="mt-2 text-[13px] text-muted">{hint}</p> : null}
      </div>
      {action ? <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

/** Title + hint on the left, controls on the right. Same size on every page. */
export function CardHeader({ title, hint, action, className }) {
  return (
    <div className={cn("mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        <h2 className="font-display text-[20px] leading-tight tracking-[-0.01em] text-ink">{title}</h2>
        {hint ? <p className="mt-0.5 text-[13px] text-muted">{hint}</p> : null}
      </div>
      {action ? <div className="flex min-w-0 shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}

// Four stats in one strip: 2×2 on phones, one row from lg, divided by hairlines.
const statCell = [
  "pr-4 lg:pl-0 lg:pr-6",
  "border-l border-line pl-5 lg:px-6",
  "border-t border-line pr-4 lg:border-l lg:border-t-0 lg:px-6",
  "border-l border-t border-line pl-5 lg:border-t-0 lg:pl-6 lg:pr-0",
];

/** `stats`: [{ label, value, pill?, sub?, tone? }] — exactly four. Sits inside a `p-0` Card. */
export function StatStrip({ stats, className }) {
  return (
    <div className={cn("mx-5 grid grid-cols-2 border-t border-line sm:mx-6 lg:grid-cols-4", className)}>
      {stats.map((s, i) => (
        <div key={s.label} className={cn("min-w-0 py-5", statCell[i])}>
          <p className="truncate text-[14px] text-ink-soft">{s.label}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span
              className={cn(
                "font-display text-[24px] leading-none tracking-[-0.02em] sm:text-[26px] xl:text-[30px]",
                s.tone === "bad" ? "text-bad" : "text-ink",
              )}
            >
              {s.value}
            </span>
            {s.pill}
          </div>
          {s.sub ? <p className="mt-2 truncate text-[12px] text-muted">{s.sub}</p> : null}
        </div>
      ))}
    </div>
  );
}

const buttonStyles = {
  primary:
    "bg-lime text-lime-ink hover:bg-lime-deep disabled:opacity-60",
  ink: "bg-ink text-surface hover:opacity-90 disabled:opacity-60",
  outline: "border border-line-strong bg-surface text-ink hover:border-ink/30 disabled:opacity-60",
  ghost: "text-ink-soft hover:bg-surface-3 hover:text-ink",
  danger: "bg-bad text-white hover:opacity-90 disabled:opacity-60",
};

const buttonSizes = {
  sm: "h-8 px-3.5 text-[13px] gap-1.5 rounded-full",
  md: "h-10 px-4.5 text-sm gap-2 rounded-full",
  lg: "h-12 px-6 text-[15px] gap-2 rounded-full",
};

export function buttonClass(variant = "primary", size = "md", className) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
    buttonStyles[variant],
    buttonSizes[size],
    className,
  );
}

export function Button({ variant, size, className, ...props }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/** Signed change pill: green when good, red when bad. */
export function Delta({ value, suffix = "%", goodWhenUp = true, className, children, variant = "arrow" }) {
  const n = Number(value) || 0;
  const good = goodWhenUp ? n >= 0 : n <= 0;
  const up = n >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[12px] tabular",
        good ? "border-good/25 bg-good-bg text-good" : "border-bad/25 bg-bad-bg text-bad",
        className,
      )}
    >
      {variant === "triangle" ? null : <Icon size={12} strokeWidth={2.2} aria-hidden />}
      {children ?? `${n > 0 ? "+" : ""}${n.toFixed(2)}${suffix}`}
      {variant === "triangle" ? (
        <Triangle size={8} strokeWidth={0} fill="currentColor" className={up ? "" : "rotate-180"} aria-hidden />
      ) : null}
    </span>
  );
}

/** Neutral bordered pill that sits next to a stat, like Delta but without a direction. */
export function StatPill({ tone = "neutral", icon: Icon, children, className }) {
  const tones = {
    neutral: "border-line-strong bg-surface-2 text-ink-soft",
    warn: "border-warn/25 bg-warn-bg text-warn",
    good: "border-good/25 bg-good-bg text-good",
    tds: "border-tds/25 bg-tint-pink text-ink",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[12px] tabular",
        tones[tone],
        className,
      )}
    >
      {Icon ? <Icon size={12} strokeWidth={2} aria-hidden /> : null}
      {children}
    </span>
  );
}

const badgeTones = {
  neutral: "bg-surface-3 text-ink-soft",
  good: "bg-good-bg text-good",
  bad: "bg-bad-bg text-bad",
  warn: "bg-warn-bg text-warn",
  info: "bg-info-bg text-info",
  lime: "bg-lime text-lime-ink",
  tds: "bg-tint-pink text-ink",
};

export function Badge({ tone = "neutral", icon: Icon, className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px]",
        badgeTones[tone],
        className,
      )}
    >
      {Icon ? <Icon size={12} strokeWidth={2} aria-hidden /> : null}
      {children}
    </span>
  );
}

export function Field({ label, htmlFor, hint, error, children, className, aside }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label ? (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={htmlFor} className="text-[13px] text-ink-soft">
            {label}
          </label>
          {aside}
        </div>
      ) : null}
      {children}
      {error ? (
        <p className="text-[12px] text-bad" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

// Focus uses an outline (not a ring/box-shadow) so the UI stays completely flat.
export const inputClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/70 outline-[3px] outline-transparent transition-[border-color,outline-color] duration-200 hover:border-line-strong focus:border-ink/40 focus:outline-solid focus:outline-[color:var(--ring)] aria-[invalid=true]:border-bad/60";

export function Input({ className, prefix, suffix, ...props }) {
  if (!prefix && !suffix) return <input className={cn(inputClass, className)} {...props} />;
  return (
    <div className="relative">
      {prefix ? (
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[15px] text-muted">
          {prefix}
        </span>
      ) : null}
      <input className={cn(inputClass, prefix && "pl-8", suffix && "pr-16", className)} {...props} />
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] text-muted">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

export function Skeleton({ className, ...props }) {
  return <div className={cn("skeleton rounded-lg", className)} {...props} />;
}

export function EmptyState({ icon: Icon, title, body, action, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {Icon ? (
        <IconTile icon={Icon} tone="lime" size="lg" className="mb-4" />
      ) : null}
      <h3 className="font-display text-lg text-ink">{title}</h3>
      {body ? <p className="mt-1 max-w-sm text-sm text-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function StatusBadge({ status }) {
  if (status === "tds_marked") {
    return (
      <Badge tone="tds">
        <span className="size-1.5 rounded-full bg-tds" aria-hidden />
        TDS marked
      </Badge>
    );
  }
  return status === "completed" ? (
    <Badge tone="good">
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      Completed
    </Badge>
  ) : (
    <Badge tone="warn">
      <span className="relative flex size-1.5" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />
        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
      </span>
      In progress
    </Badge>
  );
}
