import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Devanagari, Noto_Sans_Tamil, Noto_Sans_Gujarati, Noto_Sans_Bengali, Noto_Sans_Gurmukhi } from "next/font/google";
import "./globals.css";

const latin = Noto_Sans({ variable: "--font-latin", subsets: ["latin"] });
const deva = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari"] });
const tamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"] });
const guj = Noto_Sans_Gujarati({ variable: "--font-guj", subsets: ["gujarati"] });
const beng = Noto_Sans_Bengali({ variable: "--font-beng", subsets: ["bengali"] });
const guru = Noto_Sans_Gurmukhi({ variable: "--font-guru", subsets: ["gurmukhi"] });

export const metadata: Metadata = {
  title: "Supplier Chaser",
  description: "A voice assistant that phones your suppliers and tells you what's late.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${latin.variable} ${deva.variable} ${tamil.variable} ${guj.variable} ${beng.variable} ${guru.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
