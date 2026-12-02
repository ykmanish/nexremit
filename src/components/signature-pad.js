"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, PenLine } from "lucide-react";
import { cn } from "@/components/ui";

/**
 * Draw-to-sign pad. The canvas is always paper white with dark ink so the
 * signature prints the same in the PDF whatever the theme. `onChange` gets a
 * PNG data URL, or "" once cleared.
 */
export function SignaturePad({ onChange, invalid }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ratio = Math.max(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.2;
  }, []);

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const down = (e) => {
    e.preventDefault();
    canvasRef.current.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = "#111";
    ctx.fill();
  };
  const move = (e) => {
    if (!drawing.current) return;
    const p = point(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setEmpty(false);
    onChange(canvasRef.current.toDataURL("image/png"));
  };
  const clear = () => {
    const c = canvasRef.current;
    c.getContext("2d").clearRect(0, 0, c.width, c.height);
    setEmpty(true);
    onChange("");
  };

  return (
    <div className={cn("relative overflow-hidden rounded-2xl border bg-white", invalid ? "border-bad/60" : "border-line")}>
      <canvas
        ref={canvasRef}
        aria-label="Signature pad. Draw your signature with a finger, pen or mouse."
        className="block h-[180px] w-full cursor-crosshair touch-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
        onPointerCancel={up}
      />
      {empty ? (
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-[14px] text-neutral-400">
          <span className="flex items-center gap-2">
            <PenLine size={16} /> Sign here
          </span>
        </span>
      ) : null}
      <div className="pointer-events-none absolute inset-x-6 bottom-9 border-t border-dashed border-neutral-300" />
      <button
        type="button"
        onClick={clear}
        className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[12px] text-neutral-600 hover:bg-neutral-200"
      >
        <Eraser size={12} /> Clear
      </button>
    </div>
  );
}

/** A saved signature on the same white paper as the pad. */
export function SignaturePreview({ image, label = "Your saved signature", className }) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-line bg-white", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing for next/image to optimise */}
      <img src={image} alt={label} className="block h-[180px] w-full object-contain" />
      <div className="pointer-events-none absolute inset-x-6 bottom-9 border-t border-dashed border-neutral-300" />
    </div>
  );
}
