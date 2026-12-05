import { clsx } from "clsx";
import type { CSSProperties } from "react";

/** A shiny 3D coin. Purely decorative. */
export function Coin({ tone = "gold", size, label = "₦", className, style }: { tone?: "gold" | "navy"; size: number; label?: string; className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden
      className={clsx("coin", tone === "gold" ? "coin-gold" : "coin-navy", className)}
      style={{ width: size, height: size, fontSize: size * (label.length > 1 ? 0.36 : 0.44), ...style }}
    >
      {label}
    </span>
  );
}

/** A faceted gold gem. Purely decorative. */
export function Gem({ size, className, style }: { size: number; className?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" width={size} height={size} className={clsx("gem", className)} style={style}>
      <polygon points="50,2 92,30 78,92 22,92 8,30" fill="#e8c55a" />
      <polygon points="50,2 92,30 50,44" fill="#f7dc86" />
      <polygon points="50,2 8,30 50,44" fill="#d4af37" />
      <polygon points="8,30 50,44 22,92" fill="#b8901f" />
      <polygon points="92,30 50,44 78,92" fill="#e0bb45" />
      <polygon points="50,44 22,92 78,92" fill="#c9a12b" />
    </svg>
  );
}
