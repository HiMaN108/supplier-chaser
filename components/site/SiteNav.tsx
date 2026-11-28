"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/vision", label: "Vision" },
  { href: "/supplier", label: "Supplier phone" },
];

/** Top bar for the marketing pages; sits on the dark hero. */
export function SiteNav() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);

  // Transparent over the hero, solid once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    const raf = requestAnimationFrame(onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <nav
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled || open ? "border-b border-white/10 bg-night/90 backdrop-blur-md" : "border-b border-transparent"
      }`}
    >
      <div className={`mx-auto flex max-w-7xl items-center justify-between px-5 transition-all duration-300 lg:px-8 ${scrolled ? "py-3" : "py-5"}`}>
        <Logo />
        <div className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`text-xs font-semibold uppercase tracking-[0.14em] transition hover:text-white ${path === l.href ? "text-white" : "text-white/60"}`}
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="hidden h-11 items-center rounded-xl bg-cobalt px-5 text-sm font-semibold text-white transition hover:bg-cobalt-2 sm:inline-flex"
          >
            Open the app →
          </Link>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={open}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 text-white md:hidden"
          >
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {open && (
        <div className="mx-4 mb-4 rounded-2xl border-2 border-ink bg-cream p-2 shadow-[4px_4px_0_#1a1a1a] md:hidden">
          {[...LINKS, { href: "/dashboard", label: "Open the app →" }].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 font-semibold text-ink hover:bg-lav">
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
