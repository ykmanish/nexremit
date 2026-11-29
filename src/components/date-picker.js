"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn, inputClass } from "@/components/ui";
import { Popover } from "@/components/popover";

const DAY = 86_400_000;
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const longMonth = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const triggerFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// Dates are plain "YYYY-MM-DD" strings; all maths runs in UTC so time zones never shift a day.
const toMs = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const toIso = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (iso, n) => toIso(toMs(iso) + n * DAY);
const isoOf = (y, m, d) => toIso(Date.UTC(y, m, d));
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

function addMonths(iso, n) {
  const y = +iso.slice(0, 4);
  const m = +iso.slice(5, 7) - 1 + n;
  const ny = y + Math.floor(m / 12);
  const nm = ((m % 12) + 12) % 12;
  return isoOf(ny, nm, Math.min(+iso.slice(8, 10), daysIn(ny, nm)));
}

export function todayIST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function outOfRange(iso, min, max) {
  return (min && iso < min) || (max && iso > max);
}

function relativeLabel(iso, today) {
  if (!iso) return null;
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  return null;
}

/**
 * Date picker with a custom calendar popover. Value is "YYYY-MM-DD".
 * Controlled (`value` + `onChange`) or uncontrolled (`defaultValue`); posts
 * through a hidden input when given a `name`.
 */
export function DatePicker({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  min,
  max,
  today: todayProp,
  placeholder = "Pick a date",
  invalid,
  className,
}) {
  const [inner, setInner] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);
  const current = value !== undefined ? value : inner;
  const today = todayProp ?? todayIST();
  const rel = relativeLabel(current, today);

  const close = (reason) => {
    setOpen(false);
    if (reason !== "outside") anchorRef.current?.focus({ preventScroll: true });
  };
  const pick = (iso) => {
    if (value === undefined) setInner(iso);
    onChange?.(iso);
    close("select");
  };

  return (
    <>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <button
        ref={anchorRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close("toggle") : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          inputClass,
          "flex items-center gap-2.5 text-left",
          open && "border-ink/40 outline-solid outline-[color:var(--ring)]",
          invalid && "border-bad/60",
          className,
        )}
      >
        <CalendarDays size={17} strokeWidth={1.8} className="shrink-0 text-ink-soft" aria-hidden />
        <span className={cn("min-w-0 flex-1 truncate tabular", !current && "text-muted/80")}>
          {current ? triggerFmt.format(new Date(toMs(current))) : placeholder}
        </span>
        {rel ? (
          <span className="shrink-0 rounded-md border border-line bg-surface-2 px-1.5 py-px text-[11px] text-ink-soft">
            {rel}
          </span>
        ) : null}
        <ChevronDown
          size={16}
          className={cn("shrink-0 text-muted transition-transform duration-200", open && "rotate-180")}
          aria-hidden
        />
      </button>

      <Popover
        open={open}
        onClose={close}
        anchorRef={anchorRef}
        placement="bottom-start"
        className="w-[312px] p-3"
        role="dialog"
        aria-label="Choose a date"
      >
        <Calendar value={current} min={min} max={max} today={today} onSelect={pick} />
      </Popover>
    </>
  );
}

const slide = {
  enter: (dir) => ({ opacity: 0, x: dir * 24 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir * -24 }),
};

export function Calendar({ value, min, max, today, onSelect }) {
  const start = value || (max && today > max ? max : today);
  const [focus, setFocus] = useState(start);
  const [mode, setMode] = useState("days");
  const [dir, setDir] = useState(0);
  const [yearView, setYearView] = useState(+start.slice(0, 4));
  const gridRef = useRef(null);

  const y = +focus.slice(0, 4);
  const m = +focus.slice(5, 7) - 1;
  const monthKey = focus.slice(0, 7);

  // Keep keyboard focus on the focused day (also lands on the selected day when opening).
  useEffect(() => {
    if (mode !== "days") return;
    // Query through the stable wrapper: during the slide both months are mounted.
    gridRef.current
      ?.querySelector(`[data-month="${focus.slice(0, 7)}"] [data-date="${focus}"]`)
      ?.focus({ preventScroll: true });
  }, [focus, mode]);

  const moveTo = (iso) => {
    if (iso.slice(0, 7) !== monthKey) setDir(iso > focus ? 1 : -1);
    setFocus(iso);
  };

  const first = Date.UTC(y, m, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7; // Monday first
  const cells = Array.from({ length: 42 }, (_, i) => toIso(first + (i - lead) * DAY));
  const weeks = cells.slice(35).every((c) => c.slice(0, 7) !== monthKey) ? cells.slice(0, 35) : cells;

  const prevDisabled = min && isoOf(y, m, 1) <= min;
  const nextDisabled = max && isoOf(y, m, daysIn(y, m)) >= max;

  const onGridKey = (e) => {
    const map = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (map[e.key]) {
      e.preventDefault();
      moveTo(addDays(focus, map[e.key]));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const dow = (new Date(toMs(focus)).getUTCDay() + 6) % 7;
      moveTo(addDays(focus, e.key === "Home" ? -dow : 6 - dow));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      moveTo(addMonths(focus, (e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1)));
    }
  };

  const quick = [
    { label: "Today", iso: today },
    { label: "Yesterday", iso: addDays(today, -1) },
    { label: "A week ago", iso: addDays(today, -7) },
  ].filter((q) => !outOfRange(q.iso, min, max));

  return (
    <div className="select-none">
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setYearView(y);
            setMode((v) => (v === "days" ? "months" : "days"));
          }}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1 font-display text-[16px] text-ink transition-colors hover:bg-surface-3"
          aria-label={mode === "days" ? "Choose month and year" : "Back to days"}
        >
          {mode === "days" ? longMonth.format(new Date(first)) : yearView}
          <ChevronDown size={14} className={cn("text-muted transition-transform", mode === "months" && "rotate-180")} />
        </button>
        <div className="flex gap-1">
          <NavButton
            label={mode === "days" ? "Previous month" : "Previous year"}
            disabled={mode === "days" ? prevDisabled : min && `${yearView - 1}-12-31` < min}
            onClick={() => (mode === "days" ? moveTo(addMonths(focus, -1)) : setYearView((v) => v - 1))}
          >
            <ChevronLeft size={16} />
          </NavButton>
          <NavButton
            label={mode === "days" ? "Next month" : "Next year"}
            disabled={mode === "days" ? nextDisabled : max && `${yearView + 1}-01-01` > max}
            onClick={() => (mode === "days" ? moveTo(addMonths(focus, 1)) : setYearView((v) => v + 1))}
          >
            <ChevronRight size={16} />
          </NavButton>
        </div>
      </div>

      {mode === "days" ? (
        <>
          <div className="grid grid-cols-7 pb-1">
            {WEEKDAYS.map((d) => (
              <span key={d} className="grid h-8 place-items-center text-[11px] uppercase tracking-wide text-muted">
                {d}
              </span>
            ))}
          </div>
          <div ref={gridRef} className="relative overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={monthKey}
                data-month={monthKey}
                role="grid"
                aria-label={longMonth.format(new Date(first))}
                custom={dir}
                variants={slide}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                onKeyDown={onGridKey}
                className="grid grid-cols-7 gap-y-1"
              >
                {weeks.map((iso) => {
                  const inMonth = iso.slice(0, 7) === monthKey;
                  const disabled = outOfRange(iso, min, max);
                  const selected = iso === value;
                  const isToday = iso === today;
                  return (
                    <button
                      key={iso}
                      type="button"
                      role="gridcell"
                      data-date={iso}
                      tabIndex={iso === focus ? 0 : -1}
                      aria-selected={selected}
                      aria-disabled={disabled || undefined}
                      aria-current={isToday ? "date" : undefined}
                      aria-label={triggerFmt.format(new Date(toMs(iso)))}
                      onClick={() => !disabled && onSelect(iso)}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && !disabled) {
                          e.preventDefault();
                          onSelect(iso);
                        }
                      }}
                      className={cn(
                        "relative mx-auto grid size-9 place-items-center rounded-full text-[13px] tabular outline-none transition-colors",
                        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink",
                        selected
                          ? "bg-lime text-lime-ink"
                          : disabled
                            ? "cursor-not-allowed text-muted/40"
                            : cn("hover:bg-surface-3", inMonth ? "text-ink" : "text-muted/60"),
                        isToday && !selected && "border border-line-strong",
                      )}
                    >
                      {+iso.slice(8, 10)}
                      {isToday ? (
                        <span
                          className={cn(
                            "absolute bottom-1 size-1 rounded-full",
                            selected ? "bg-lime-ink" : "bg-lime-deep",
                          )}
                          aria-hidden
                        />
                      ) : null}
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="grid grid-cols-3 gap-1.5 py-1"
        >
          {MONTHS.map((label, i) => {
            const firstDay = isoOf(yearView, i, 1);
            const lastDay = isoOf(yearView, i, daysIn(yearView, i));
            const disabled = (max && firstDay > max) || (min && lastDay < min);
            const current = yearView === y && i === m;
            return (
              <button
                key={label}
                type="button"
                disabled={disabled}
                onClick={() => {
                  const day = Math.min(+focus.slice(8, 10), daysIn(yearView, i));
                  let next = isoOf(yearView, i, day);
                  if (max && next > max) next = max;
                  if (min && next < min) next = min;
                  setDir(next > focus ? 1 : -1);
                  setFocus(next);
                  setMode("days");
                }}
                className={cn(
                  "h-11 rounded-xl text-[13px] transition-colors disabled:cursor-not-allowed disabled:text-muted/40",
                  current ? "bg-lime text-lime-ink" : "text-ink hover:bg-surface-3",
                )}
              >
                {label}
              </button>
            );
          })}
        </motion.div>
      )}

      {quick.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => onSelect(q.iso)}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-[12px] transition-colors",
                q.iso === value
                  ? "border-transparent bg-ink text-surface"
                  : "border-line text-ink-soft hover:border-line-strong hover:text-ink",
              )}
            >
              {q.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function NavButton({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-full border border-line text-ink-soft transition-colors hover:border-line-strong hover:text-ink disabled:pointer-events-none disabled:opacity-35"
    >
      {children}
    </button>
  );
}
