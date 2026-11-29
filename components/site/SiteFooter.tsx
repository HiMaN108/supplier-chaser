import Link from "next/link";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="bg-night text-white/70">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">
            An AI that phones your suppliers in their language, so small Indian manufacturers stop losing hours (and production days) to follow-up calls.
          </p>
          <p className="mt-6 text-xs uppercase tracking-[0.14em] text-white/40">Built for Bharat hackathon · Team Class A</p>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-white/40">Product</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/dashboard" className="hover:text-white">Live demo</Link></li>
            <li><Link href="/supplier" className="hover:text-white">Live phone</Link></li>
            <li><Link href="/#how" className="hover:text-white">How it works</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-white/40">Project</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/vision" className="hover:text-white">Vision &amp; why</Link></li>
            <li><a href="https://github.com/HiMaN108/supplier-chaser" target="_blank" rel="noreferrer" className="hover:text-white">GitHub ↗</a></li>
            <li>Esha Kar &amp; Himanshu Maurya</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-white/40 lg:px-8">
          Voice by Sarvam AI · Reasoning by Gemini / Claude · Made with a lot of mineral water 💧
        </p>
      </div>
    </footer>
  );
}
