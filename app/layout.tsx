import type { Metadata, Viewport } from "next";
import { DM_Sans, Newsreader } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { LexiconCloudSync } from "@/components/LexiconCloudSync";
import { SpeechCloudSync } from "@/components/SpeechCloudSync";
import { Providers } from "@/components/Providers";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Lexy",
  description: "A quiet place to spend time with words. Look up a word, or find the word for what you mean.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Lexy",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF9F4" },
    { media: "(prefers-color-scheme: dark)", color: "#161513" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${newsreader.variable} h-full antialiased`}>
      <body className="min-h-dvh touch-manipulation font-sans">
        <Providers>
          <RegisterSW />
          <AppShell>{children}</AppShell>
          <LexiconCloudSync />
          <SpeechCloudSync />
        </Providers>
      </body>
    </html>
  );
}
