"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, animate, motion, useInView } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/components/ui";

const ease = [0.22, 1, 0.36, 1];
const noopSubscribe = () => () => {};

/** Children fade and rise in one after another. */
export function Stagger({ children, className, delay = 0, as = "div" }) {
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: delay } } }}
    >
      {children}
    </Comp>
  );
}

export function Item({ children, className, as = "div", ...props }) {
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      variants={{
        hidden: { opacity: 0, y: 14, filter: "blur(4px)" },
        show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.5, ease } },
      }}
      {...props}
    >
      {children}
    </Comp>
  );
}

export function FadeIn({ children, className, delay = 0, y = 12 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up to `value` when it scrolls into view, then tweens on change. */
export function AnimatedNumber({ value, format = (n) => n.toFixed(0), className }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(from.current, value, {
      duration: 0.9,
      ease,
      onUpdate: (v) => setDisplay(v),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, inView]);

  return (
    <span ref={ref} className={cn("tabular", className)}>
      {format(inView ? display : 0)}
    </span>
  );
}

/** Height-animated reveal for conditional form sections. */
export function Reveal({ show, children, className }) {
  return (
    <AnimatePresence initial={false}>
      {show ? (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.3, ease }}
          className="overflow-hidden"
        >
          <div className={className}>{children}</div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function Modal({ open, onClose, title, description, children, size = "md", footer }) {
  // true only in the browser, so the portal never renders during SSR
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    // A popover inside the modal handles Escape first and marks it handled.
    const onKey = (e) => e.key === "Escape" && !e.defaultPrevented && onClose?.();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted) return null;
  const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" };

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cn(
              "relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-surface sm:rounded-[28px]",
              widths[size],
            )}
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div>
                <h2 className="font-display text-xl text-ink">{title}</h2>
                {description ? <p className="mt-1 text-[13px] text-muted">{description}</p> : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-surface-3 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
            {footer ? <div className="border-t border-line bg-surface-2 px-6 py-4">{footer}</div> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

/** Two-option segmented switch, e.g. Yes / No. Writes its value to a hidden input. */
export function Segmented({ name, value, onChange, options, className, size = "md" }) {
  return (
    <div className={cn("inline-flex rounded-full bg-surface-3 p-1", className)} role="radiogroup">
      {name ? <input type="hidden" name={name} value={value} /> : null}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.label}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative whitespace-nowrap rounded-full transition-colors",
              size === "sm" ? "px-3 py-1 text-[12px]" : "px-4 py-1.5 text-[13px]",
              active ? "text-surface" : "text-ink-soft hover:text-ink",
            )}
          >
            {active ? (
              <motion.span
                layoutId={`seg-${name ?? options.map((o) => o.value).join("-")}`}
                className="absolute inset-0 rounded-full bg-ink"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            ) : null}
            <span className="relative z-10 flex items-center gap-1.5">
              {opt.icon ? <opt.icon size={14} strokeWidth={1.9} /> : null}
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
