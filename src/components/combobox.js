"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { cn, inputClass } from "@/components/ui";
import { Popover } from "@/components/popover";

const swatches = ["bg-tint-lime", "bg-tint-blue", "bg-tint-pink", "bg-tint-yellow"];

function Initial({ text }) {
  const code = [...text].reduce((s, c) => s + c.charCodeAt(0), 0);
  return (
    <span className={cn("grid size-7 place-items-center rounded-lg text-[12px] text-ink", swatches[code % swatches.length])}>
      {text.slice(0, 1).toUpperCase()}
    </span>
  );
}

/**
 * Free-text input with a styled suggestion list (replaces <datalist>).
 * Uncontrolled: posts the typed text through `name`.
 */
export function Combobox({ id, name, defaultValue = "", options = [], placeholder, invalid, autoFocus, hint }) {
  const [text, setText] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const anchorRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId();
  const listId = `${uid}-list`;

  const q = text.trim().toLowerCase();
  const exact = options.some((o) => o.toLowerCase() === q);
  const matches = !q || exact ? options : options.filter((o) => o.toLowerCase().includes(q));
  const showList = open && matches.length > 0;

  useEffect(() => {
    if (!showList || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [showList, active]);

  const pick = (value) => {
    setText(value);
    setOpen(false);
    setActive(-1);
    inputRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      setActive((a) => (a + 1) % Math.max(matches.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) setOpen(true);
      setActive((a) => (a <= 0 ? matches.length - 1 : a - 1));
    } else if (e.key === "Enter" && showList && active >= 0) {
      e.preventDefault();
      pick(matches[active]);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <>
      <div ref={anchorRef} className="relative">
        <input
          ref={inputRef}
          id={id}
          name={name}
          value={text}
          placeholder={placeholder}
          autoComplete="off"
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${uid}-opt-${active}` : undefined}
          aria-invalid={invalid || undefined}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className={cn(inputClass, "pr-10", showList && "border-ink/40 outline-solid outline-[color:var(--ring)]")}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={showList ? "Hide suggestions" : "Show suggestions"}
          onClick={() => {
            setOpen((o) => !o);
            inputRef.current?.focus();
          }}
          className="absolute inset-y-0 right-1 my-auto grid size-9 place-items-center rounded-lg text-muted transition-colors hover:text-ink"
        >
          <ChevronDown size={16} className={cn("transition-transform duration-200", showList && "rotate-180")} />
        </button>
      </div>

      <Popover
        open={showList}
        onClose={() => setOpen(false)}
        anchorRef={anchorRef}
        placement="bottom-start"
        matchWidth
        className="p-1.5"
      >
        {hint ? <p className="px-2.5 pb-1 pt-1 text-[11px] uppercase tracking-[0.1em] text-muted">{hint}</p> : null}
        <ul ref={listRef} id={listId} role="listbox" className="max-h-60 overflow-y-auto">
          {matches.map((opt, i) => {
            const selected = opt.toLowerCase() === q;
            return (
              <li
                key={opt}
                id={`${uid}-opt-${i}`}
                role="option"
                aria-selected={selected}
                data-index={i}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => active !== i && setActive(i)}
                onClick={() => pick(opt)}
                className="relative flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5"
              >
                {i === active ? (
                  <motion.span
                    layoutId={`${uid}-hl`}
                    className="absolute inset-0 rounded-xl bg-surface-3"
                    transition={{ type: "spring", stiffness: 650, damping: 42 }}
                  />
                ) : null}
                <span className="relative">
                  <Initial text={opt} />
                </span>
                <span className="relative flex-1 truncate text-[14px] text-ink">{opt}</span>
                {selected ? <Check size={15} strokeWidth={2.2} className="relative text-ink" /> : null}
              </li>
            );
          })}
        </ul>
      </Popover>
    </>
  );
}
