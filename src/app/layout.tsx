import type { Metadata, Viewport } from "next";
import { Mukta } from "next/font/google";
import type { ReactNode } from "react";
import { dictionaryFor } from "@/i18n";
import { currentLang } from "@/server/session";
import "./globals.css";

const mukta = Mukta({ subsets: ["devanagari", "latin"], weight: ["400", "600", "700"], variable: "--font-mukta" });

export async function generateMetadata(): Promise<Metadata> {
  const t = dictionaryFor(await currentLang());
  return { title: t.appName, description: t.tagline };
}

export const viewport: Viewport = { themeColor: "#0b4f5c" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await currentLang()} className={mukta.variable}>
      <body>{children}</body>
    </html>
  );
}
