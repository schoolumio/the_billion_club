import Link from "next/link";
import { clsx } from "clsx";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight, FlaskConical, Hourglass, Lightbulb, Target, ShieldCheck } from "lucide-react";
import { Coin, Gem } from "@/components/ui/Decor";

export function Eyebrow({ children, tone = "gold", className }: { children: ReactNode; tone?: "gold" | "navy" | "light"; className?: string }) {
  return (
    <p
      className={clsx(
        "inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em]",
        tone === "gold" && "text-gold-deep",
        tone === "navy" && "text-navy-500",
        tone === "light" && "text-gold-300",
        className,
      )}
    >
      <span className={clsx("h-px w-6", tone === "light" ? "bg-gold-300" : "bg-gold-500")} />
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "left",
  tone = "dark",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "left" | "center";
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <div className={clsx("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow tone={tone === "light" ? "light" : "gold"} className={align === "center" ? "justify-center" : ""}>{eyebrow}</Eyebrow>}
      <h2 className={clsx("mt-4 text-[2rem] leading-[1.02] sm:text-[2.6rem] lg:text-[3.25rem]", tone === "light" ? "on-dark text-white" : "text-navy-950")}>{title}</h2>
      {lead && <p className={clsx("mt-5 text-base font-medium leading-relaxed sm:text-lg", tone === "light" ? "text-navy-200" : "text-navy-600")}>{lead}</p>}
    </div>
  );
}

type BtnVariant = "gold" | "navy" | "outline" | "outline-light" | "ghost";
const btn: Record<BtnVariant, string> = {
  gold: "bg-gold-500 text-navy-950 hover:bg-gold-400 shadow-[0_10px_28px_-12px_rgba(166,127,18,0.85)]",
  navy: "bg-navy-950 text-white hover:bg-navy-800",
  outline: "border-[1.5px] border-navy-950 text-navy-950 hover:bg-navy-950 hover:text-white bg-transparent",
  "outline-light": "border-[1.5px] border-white/40 text-white hover:bg-white/10",
  ghost: "text-navy-800 hover:text-navy-950 hover:bg-navy-50",
};

export function LinkButton({ href, variant = "gold", arrow, className, children, ...rest }: ComponentProps<typeof Link> & { variant?: BtnVariant; arrow?: boolean }) {
  return (
    <Link
      href={href}
      className={clsx("group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[0.95rem] font-bold transition-all duration-300", btn[variant], className)}
      {...rest}
    >
      {children}
      {arrow && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />}
    </Link>
  );
}

export function Button({ variant = "gold", className, ...rest }: ComponentProps<"button"> & { variant?: BtnVariant }) {
  return (
    <button
      className={clsx("inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-60", btn[variant], className)}
      {...rest}
    />
  );
}

/**
 * Status labels used everywhere a figure or feature appears, so nobody can
 * mistake a target or demonstration for an achievement.
 */
export type StatusKind = "target" | "demo" | "proposed" | "pending" | "live" | "projection";
const status: Record<StatusKind, { label: string; cls: string; Icon: typeof Target }> = {
  target: { label: "Target — not yet reached", cls: "bg-gold-50 text-gold-800 ring-gold-200", Icon: Target },
  projection: { label: "Estimate", cls: "bg-gold-50 text-gold-800 ring-gold-200", Icon: Target },
  demo: { label: "Sample data", cls: "bg-violet-50 text-violet-800 ring-violet-200", Icon: FlaskConical },
  proposed: { label: "Planned", cls: "bg-sky-50 text-sky-800 ring-sky-200", Icon: Lightbulb },
  pending: { label: "Starts after approval", cls: "bg-amber-50 text-amber-800 ring-amber-200", Icon: Hourglass },
  live: { label: "Ready now", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200", Icon: ShieldCheck },
};

export function StatusBadge({ kind, label, className }: { kind: StatusKind; label?: string; className?: string }) {
  const s = status[kind];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.7rem] font-semibold ring-1 ring-inset", s.cls, className)}>
      <s.Icon className="h-3 w-3" aria-hidden />
      {label ?? s.label}
    </span>
  );
}

export function Card({ className, children, ...rest }: ComponentProps<"div">) {
  return (
    <div className={clsx("rounded-3xl border border-navy-100/80 bg-white p-6 shadow-[0_1px_2px_rgba(11,24,52,0.04),0_16px_40px_-26px_rgba(11,24,52,0.22)]", className)} {...rest}>
      {children}
    </div>
  );
}

export function PageHero({ eyebrow, title, lead, children }: { eyebrow: string; title: ReactNode; lead: ReactNode; children?: ReactNode }) {
  return (
    <section className="waves relative overflow-hidden pb-16 pt-32 sm:pb-24 sm:pt-40">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[34rem] md:block" aria-hidden>
        <Coin tone="navy" size={230} className="right-[4%] top-[26%] animate-float" />
        <Coin tone="gold" size={150} label="100" className="right-[38%] top-[52%] animate-float [animation-delay:1.5s]" />
        <Gem size={70} style={{ right: "44%", top: "24%" }} />
      </div>
      <div className="container-x relative">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mt-5 max-w-3xl animate-fade-up text-[2.6rem] leading-[0.98] text-navy-950 sm:text-6xl lg:text-[4.5rem]">{title}</h1>
        <p className="mt-6 max-w-2xl animate-fade-up text-lg font-medium leading-relaxed text-navy-600 [animation-delay:120ms]">{lead}</p>
        {children && <div className="mt-8 animate-fade-up [animation-delay:200ms]">{children}</div>}
      </div>
    </section>
  );
}

export function Callout({ tone = "info", title, children, className }: { tone?: "info" | "warning" | "gold"; title: string; children: ReactNode; className?: string }) {
  return (
    <div
      className={clsx(
        "rounded-2xl border p-5 sm:p-6",
        tone === "info" && "border-navy-200 bg-navy-50",
        tone === "warning" && "border-amber-200 bg-amber-50",
        tone === "gold" && "border-gold-200 bg-gold-50",
        className,
      )}
    >
      <p className={clsx("text-sm font-semibold", tone === "warning" ? "text-amber-900" : "text-navy-900")}>{title}</p>
      <div className={clsx("mt-2 text-sm leading-relaxed", tone === "warning" ? "text-amber-900/90" : "text-navy-700")}>{children}</div>
    </div>
  );
}
