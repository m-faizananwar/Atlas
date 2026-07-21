import type { Metadata } from "next";
import { Geist_Mono, Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
});

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const SITE_URL = process.env.APP_URL || "https://147-224-166-107.nip.io";
const TITLE = "Atlas · The AI operating system for software delivery";
const DESCRIPTION =
  "Deploy, break, and watch AI investigate with linked evidence, replay the timeline you didn't take, and prove a fix red-to-green on your real code before it ships. The engineer supervises, not debugs.";

// A proper social card so the link reads as a product, not a bare URL, when it
// is pasted on Devpost or shared. Text-based (no image asset) — safe and enough.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "Atlas",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Atlas",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${fontMono.variable} ${spaceGrotesk.variable} font-sans`}
      >
        {children}
      </body>
    </html>
  );
}
