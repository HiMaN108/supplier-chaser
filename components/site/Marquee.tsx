const WORDS = ["नमस्ते", "வணக்கம்", "નમસ્તે", "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "নমস্কার", "नमस्कार", "Hello"];
const LANGS = ["Hindi", "Tamil", "Gujarati", "Punjabi", "Bengali", "Marathi", "English"];

/** Endless strip of greetings in every language the assistant speaks. */
export function Marquee({ className = "" }: { className?: string }) {
  const items = WORDS.map((w, i) => ({ w, l: LANGS[i] }));
  const row = [...items, ...items];
  return (
    <div className={`overflow-hidden border-y-2 border-ink bg-peach py-3 ${className}`} aria-label="Languages: Hindi, Tamil, Gujarati, Punjabi, Bengali, Marathi, English">
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap" aria-hidden>
        {[...row, ...row].map((it, i) => (
          <span key={i} className="flex items-center gap-3 font-display text-2xl font-bold text-ink">
            {it.w}
            <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-semibold uppercase tracking-widest text-peach">{it.l}</span>
            <span className="text-ink/40">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
