"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/components/ui";

const ease = [0.22, 1, 0.36, 1];
const EDGE = 8;
const noopSubscribe = () => () => {};

/** true only in the browser, so portals never render during SSR. */
export function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** Puts `panel` next to `anchor`, flipping to the other side when it would leave the viewport. */
function place(panel, anchor, placement, offset, matchWidth) {
  const r = anchor.getBoundingClientRect();
  // Exposed as a variable so callers can combine it, e.g. min-w-[max(var(--anchor-w),13rem)].
  if (matchWidth) panel.style.setProperty("--anchor-w", `${r.width}px`);
  const w = panel.offsetWidth;
  const h = panel.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  let [side, align = "start"] = placement.split("-");

  const fitsBelow = r.bottom + offset + h <= vh - EDGE;
  const fitsAbove = r.top - offset - h >= EDGE;
  if (side === "bottom" && !fitsBelow && fitsAbove) side = "top";
  else if (side === "top" && !fitsAbove && fitsBelow) side = "bottom";

  let top = side === "bottom" ? r.bottom + offset : r.top - offset - h;
  let left = align === "end" ? r.right - w : align === "center" ? r.left + r.width / 2 - w / 2 : r.left;
  left = Math.min(Math.max(EDGE, left), vw - w - EDGE);
  top = Math.min(Math.max(EDGE, top), Math.max(EDGE, vh - h - EDGE));

  panel.style.top = `${Math.round(top)}px`;
  panel.style.left = `${Math.round(left)}px`;
  panel.style.transformOrigin = `${align === "end" ? "right" : align === "center" ? "center" : "left"} ${
    side === "bottom" ? "top" : "bottom"
  }`;
}

function Panel({
  anchorRef,
  onClose,
  placement = "bottom-start",
  offset = 8,
  matchWidth = false,
  initialFocus,
  className,
  children,
  ...props
}) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Position before paint, then follow scroll / resize / size changes.
  useLayoutEffect(() => {
    const panel = ref.current;
    const anchor = anchorRef.current;
    if (!panel || !anchor) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => place(panel, anchor, placement, offset, matchWidth));
    };
    place(panel, anchor, placement, offset, matchWidth);
    const ro = new ResizeObserver(update);
    ro.observe(panel);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [anchorRef, placement, offset, matchWidth]);

  // Outside click and Escape. Escape is caught first (capture) so an enclosing
  // modal stays open when only the popover should close.
  useEffect(() => {
    const onPointer = (e) => {
      if (ref.current?.contains(e.target) || anchorRef.current?.contains(e.target)) return;
      onCloseRef.current?.("outside");
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current?.("escape");
    };
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [anchorRef]);

  useEffect(() => {
    const panel = ref.current;
    if (!panel || !initialFocus) return;
    const target = typeof initialFocus === "string" ? panel.querySelector(initialFocus) : panel;
    (target ?? panel).focus({ preventScroll: true });
  }, [initialFocus]);

  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      className={cn(
        "fixed left-0 top-0 z-[70] rounded-2xl border border-line bg-surface text-ink outline-none",
        matchWidth && "min-w-[var(--anchor-w)]",
        className,
      )}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
      transition={{ duration: 0.18, ease }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/**
 * Floating panel anchored to `anchorRef`. Rendered in a portal so it is never
 * clipped by scrolling containers (cards, modals).
 */
export function Popover({ open, ...props }) {
  const mounted = useMounted();
  if (!mounted) return null;
  return createPortal(<AnimatePresence>{open ? <Panel {...props} /> : null}</AnimatePresence>, document.body);
}

/* ───────── Dropdown menu ───────── */

const MenuContext = createContext({ close: () => {} });

const ITEM = '[role="menuitem"]:not([aria-disabled="true"])';

/**
 * Action menu. `trigger` is a render prop that receives the props to spread on
 * a <button>. `label` names the menu; icon-only triggers add their own aria-label.
 */
export function Menu({ trigger, children, placement = "bottom-end", matchWidth = false, className, label }) {
  const [state, setState] = useState({ open: false, viaKeyboard: false });
  const anchorRef = useRef(null);
  const id = useId();

  const close = (reason) => {
    setState((s) => ({ ...s, open: false }));
    if (reason !== "outside") anchorRef.current?.focus({ preventScroll: true });
  };

  const onKeyDown = (e) => {
    const items = [...e.currentTarget.querySelectorAll(ITEM)];
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    const go = (n) => {
      e.preventDefault();
      items[(n + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i < 0 ? items.length - 1 : i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Tab") {
      e.preventDefault();
      close("tab");
    }
  };

  return (
    <>
      {trigger({
        ref: anchorRef,
        type: "button",
        "aria-haspopup": "menu",
        "aria-expanded": state.open,
        "aria-controls": state.open ? id : undefined,
        onClick: (e) => setState((s) => ({ open: !s.open, viaKeyboard: e.detail === 0 })),
        onKeyDown: (e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setState({ open: true, viaKeyboard: true });
          }
        },
      })}
      <Popover
        open={state.open}
        onClose={close}
        anchorRef={anchorRef}
        placement={placement}
        matchWidth={matchWidth}
        initialFocus={state.viaKeyboard ? ITEM : true}
        className={cn(matchWidth ? "min-w-[max(var(--anchor-w),220px)]" : "min-w-[220px]", "p-1.5", className)}
        role="menu"
        id={id}
        aria-label={label}
        onKeyDown={onKeyDown}
      >
        <MenuContext.Provider value={{ close }}>{children}</MenuContext.Provider>
      </Popover>
    </>
  );
}

const itemTones = {
  default: "text-ink hover:bg-surface-2 focus:bg-surface-2",
  bad: "text-bad hover:bg-bad-bg focus:bg-bad-bg",
};

export function MenuItem({ icon: Icon, children, onSelect, href, tone = "default", type = "button", hint, className, ...props }) {
  const { close } = useContext(MenuContext);
  const cls = cn(
    "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[14px] outline-none transition-colors",
    itemTones[tone],
    className,
  );
  const inner = (
    <>
      {Icon ? <Icon size={16} strokeWidth={1.8} className="shrink-0 opacity-80" aria-hidden /> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint ? <span className="text-[12px] text-muted">{hint}</span> : null}
    </>
  );
  if (href) {
    return (
      <Link role="menuitem" href={href} className={cls} onClick={() => close("select")} {...props}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      role="menuitem"
      type={type}
      className={cls}
      onClick={(e) => {
        onSelect?.(e);
        if (type !== "submit") close("select");
      }}
      {...props}
    >
      {inner}
    </button>
  );
}

export function MenuLabel({ children, className }) {
  return <div className={cn("px-2.5 pb-1 pt-1.5 text-[11px] uppercase tracking-[0.1em] text-muted", className)}>{children}</div>;
}

export function MenuSeparator() {
  return <div role="separator" className="-mx-1.5 my-1.5 h-px bg-line" />;
}
