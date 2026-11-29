import { ArrowRight, Euro, IndianRupee } from "lucide-react";
import { NexarrowMark, NexarrowWordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { FadeIn } from "@/components/motion";

function FlowStep({ icon: Icon, label, sub, delay }) {
  return (
    <FadeIn delay={delay} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
      <div className="grid size-10 place-items-center rounded-xl bg-lime text-lime-ink">
        {Icon ? <Icon size={18} strokeWidth={1.9} /> : <span className="font-display text-[13px]">₮</span>}
      </div>
      <div>
        <p className="text-[14px] text-white">{label}</p>
        <p className="text-[12px] text-white/50">{sub}</p>
      </div>
    </FadeIn>
  );
}

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#0d0d0d] p-10 text-white lg:flex lg:flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #cff27f 0%, transparent 65%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            maskImage: "radial-gradient(ellipse at 30% 40%, #000 20%, transparent 75%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <NexarrowMark className="size-10" />
          <NexarrowWordmark invert className="w-[118px]" />
        </div>

        <div className="relative my-auto max-w-md py-10">
          <FadeIn>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-[12px] text-white/70">
              <span className="size-1.5 rounded-full bg-lime" /> Remit Desk
            </p>
            <h1 className="font-display text-[44px] leading-[1.05] tracking-[-0.02em]">
              Every rupee, every spread, <span className="text-lime">accounted for.</span>
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-white/60">
              Log each remittance, follow it through EUR and USDT, and see the profit you actually kept after TDS.
            </p>
          </FadeIn>

          <div className="mt-8 grid gap-2.5">
            <FlowStep icon={IndianRupee} label="Remit INR" sub="Track your ₹10L LRS limit per account" delay={0.15} />
            <div className="flex justify-center text-white/30" aria-hidden>
              <ArrowRight size={16} className="rotate-90" />
            </div>
            <FlowStep icon={Euro} label="Receive EUR" sub="TDS adjusted automatically" delay={0.25} />
            <div className="flex justify-center text-white/30" aria-hidden>
              <ArrowRight size={16} className="rotate-90" />
            </div>
            <FlowStep label="Buy USDT, sell for INR" sub="Final amount and profit worked out for you" delay={0.35} />
          </div>
        </div>

        <p className="relative text-[12px] text-white/40">© Nexarrow · nexarrow.eu</p>
      </aside>

      <div className="relative flex flex-col bg-surface">
        <div className="flex items-center justify-between p-5 lg:justify-end">
          <span className="flex items-center gap-2.5 lg:hidden">
            <NexarrowMark />
            <NexarrowWordmark className="w-[96px]" />
          </span>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-16">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </div>
    </div>
  );
}
