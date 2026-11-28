import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Serif_Display, Plus_Jakarta_Sans, Noto_Sans_Devanagari, Noto_Sans_Tamil, Noto_Sans_Gujarati, Noto_Sans_Bengali, Noto_Sans_Gurmukhi } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const dmsans = DM_Sans({ variable: "--font-dmsans", subsets: ["latin"] });
const dmserif = DM_Serif_Display({ variable: "--font-dmserif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const deva = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari"] });
const tamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"] });
const guj = Noto_Sans_Gujarati({ variable: "--font-guj", subsets: ["gujarati"] });
const beng = Noto_Sans_Bengali({ variable: "--font-beng", subsets: ["bengali"] });
const guru = Noto_Sans_Gurmukhi({ variable: "--font-guru", subsets: ["gurmukhi"] });

export const metadata: Metadata = {
  title: { default: "Supplier Chaser: AI that calls your suppliers", template: "%s · Supplier Chaser" },
  description: "Supplier Chaser phones your suppliers in Hindi, Tamil, Gujarati, Punjabi and Bengali, asks if the PO is dispatched, and tells you what's late.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d1613",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${dmsans.variable} ${dmserif.variable} ${deva.variable} ${tamil.variable} ${guj.variable} ${beng.variable} ${guru.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-cream text-ink">{children}</body>
    </html>
  );
}
