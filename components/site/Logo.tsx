import Link from "next/link";

/** Waveform mark + wordmark. The bars echo a voice level meter. */
export function Logo({ tone = "light", href = "/" }: { tone?: "light" | "dark"; href?: string }) {
  const text = tone === "light" ? "text-white" : "text-ink";
  return (
    <Link href={href} className={`group flex items-center gap-2 ${text}`} aria-label="Supplier Chaser home">
      <span className="flex h-8 w-8 items-center justify-center gap-[3px] rounded-lg bg-peach">
        {[0.5, 1, 0.7, 0.9].map((h, i) => (
          <span
            key={i}
            className="w-[3px] origin-center rounded-full bg-ink group-hover:animate-wave"
            style={{ height: `${h * 16}px`, animationDelay: `${i * 0.12}s` }}
          />
        ))}
      </span>
      <span className="font-display text-lg font-bold tracking-tight">
        supplier<span className="font-serif font-normal italic">chaser</span>
      </span>
    </Link>
  );
}
