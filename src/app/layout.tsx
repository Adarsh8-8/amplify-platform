import type { Metadata } from "next";
import { Inter, Manrope, JetBrains_Mono } from "next/font/google";
import { BRAND_CONFIG } from "@/config/brand";
import {
  isLivePaymentsEnabled,
  isSupabaseConfigured,
  isYouTubeConfigured,
} from "@/lib/supabase/config";
import { DemoEnvironmentBanner } from "@/components/shared/demo-banner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.name} — Music Promotion & Creator Rewards Marketplace`,
  description:
    "Connect music with creative short-form video editors. Launch promotional campaigns with transparent budgets and verified workflows.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${manrope.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-[#F8F9F6] text-[#141713] antialiased">
        <DemoEnvironmentBanner
          supabaseConfigured={isSupabaseConfigured()}
          youtubeConfigured={isYouTubeConfigured()}
          livePaymentsEnabled={isLivePaymentsEnabled()}
        />
        {children}
      </body>
    </html>
  );
}
