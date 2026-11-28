import type { ReactNode } from "react";

const TONES = {
  lav: "bg-lav text-ink",
  peach: "bg-peach text-ink",
  pink: "bg-pink text-ink",
  mint: "bg-mint text-ink",
  lime: "bg-lime text-ink",
  cream: "bg-cream text-ink",
  ink: "bg-ink text-cream",
} as const;

/** A tilted, outlined label: the Gen-Z layer on top of the clean base theme. */
export function Sticker({
  children,
  tone = "lav",
  rotate = -3,
  className = "",
  float = false,
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
  rotate?: number;
  className?: string;
  float?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 text-sm font-bold shadow-[3px_3px_0_#1a1a1a] ${TONES[tone]} ${float ? "animate-float" : ""} ${className}`}
      style={{ transform: `rotate(${rotate}deg)`, ["--r" as string]: `${rotate}deg` }}
    >
      {children}
    </span>
  );
}
