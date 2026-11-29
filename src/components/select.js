"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { cn, inputClass } from "@/components/ui";
import { Popover } from "@/components/popover";

const sizes = {
  md: "h-11 rounded-xl px-3.5 text-[15px]",
  sm: "h-9 rounded-xl px-3 text-[13px]",
};

/**
 * Custom listbox select. Works controlled (`value` + `onChange`) and posts its
 * value through a hidden input when given a `name`.
 *
 * options: [{ value, label, description?, leading?, trailing?, disabled? }]
 */
export function Select({
  id,
  name,
  value,
  onChange,
  options,
  placeholder = "Select…",
  size = "md",
  icon: Icon,
  placement = "bottom-start",
  className,
  panelClassName,
  invalid,
  "aria-label": ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const anchorRef = useRef(null);
  const listRef = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const uid = useId();
  const listId = `${uid}-list`;

  const selectedIndex = options.findIndex((o) => String(o.value) === String(value));
  const selected = options[selectedIndex];

  const enabled = (i) => options[i] && !options[i].disabled;
  const step = (from, dir) => {
    let i = from;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (enabled(i)) return i;
    }
    return from;
  };

  const show = (index) => {
    setActive(index ?? (selectedIndex >= 0 ? selectedIndex : step(-1, 1)));
    setOpen(true);
  };
  const close = (reason) => {
    setOpen(false);
    if (reason !== "outside") anchorRef.current?.focus({ preventScroll: true });
  };
  const choose = (i) => {
    if (!enabled(i)) return;
    onChange?.(options[i].value);
    close("select");
  };

  useEffect(() => {
    if (open) listRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const typeAhead = (key, now) => {
    typed.current = { text: now - typed.current.at > 600 ? key : typed.current.text + key, at: now };
    const q = typed.current.text.toLowerCase();
    const i = options.findIndex((o, idx) => enabled(idx) && String(o.label).toLowerCase().startsWith(q));
    if (i >= 0) setActive(i);
  };

  const onListKey = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => step(a < 0 ? 0 : a, -1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(step(options.length, -1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Tab") {
      e.preventDefault();
      close("tab");
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      typeAhead(e.key, e.timeStamp);
    }
  };

  return (
    <>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <button
        ref={anchorRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close("toggle") : show())}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
            e.preventDefault();
            show(e.key === "ArrowUp" ? step(selectedIndex < 0 ? 0 : selectedIndex, -1) : undefined);
          }
        }}
        className={cn(
          inputClass,
          sizes[size],
          "flex items-center gap-2 text-left",
          open && "border-ink/40 outline-solid outline-[color:var(--ring)]",
          invalid && "border-bad/60",
          className,
        )}
      >
        {Icon ? <Icon size={size === "sm" ? 14 : 16} strokeWidth={1.9} className="shrink-0 text-ink-soft" aria-hidden /> : null}
        {selected?.leading && size === "md" ? <span className="shrink-0">{selected.leading}</span> : null}
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted/80")}>
          {selected ? selected.triggerLabel ?? selected.label : placeholder}
        </span>
        <ChevronDown
          size={size === "sm" ? 14 : 16}
          className={cn("shrink-0 text-muted transition-transform duration-200", open && "rotate-180")}
          aria-hidden
        />
      </button>

      <Popover
        open={open}
        onClose={close}
        anchorRef={anchorRef}
        placement={placement}
        matchWidth
        className={cn("p-1.5", size === "sm" && "min-w-[max(var(--anchor-w),13rem)]", panelClassName)}
      >
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={ariaLabel}
          aria-activedescendant={active >= 0 ? `${uid}-opt-${active}` : undefined}
          onKeyDown={onListKey}
          className="max-h-72 overflow-y-auto outline-none"
        >
          {options.map((opt, i) => {
            const isSelected = i === selectedIndex;
            const isActive = i === active;
            return (
              <li
                key={String(opt.value)}
                id={`${uid}-opt-${i}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={opt.disabled || undefined}
                data-index={i}
                onMouseMove={() => enabled(i) && active !== i && setActive(i)}
                onClick={() => choose(i)}
                className={cn(
                  "relative flex items-center gap-3 rounded-xl px-2.5 py-2",
                  opt.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId={`${uid}-hl`}
                    className="absolute inset-0 rounded-xl bg-surface-3"
                    transition={{ type: "spring", stiffness: 650, damping: 42 }}
                  />
                ) : null}
                {opt.leading ? <span className="relative shrink-0">{opt.leading}</span> : null}
                <span className="relative min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">{opt.label}</span>
                  {opt.description ? (
                    <span className="block truncate text-[12px] text-muted">{opt.description}</span>
                  ) : null}
                </span>
                {opt.trailing ? <span className="relative shrink-0">{opt.trailing}</span> : null}
                <Check
                  size={16}
                  strokeWidth={2.2}
                  className={cn("relative shrink-0 text-ink transition-opacity", isSelected ? "opacity-100" : "opacity-0")}
                  aria-hidden
                />
              </li>
            );
          })}
        </ul>
      </Popover>
    </>
  );
}
