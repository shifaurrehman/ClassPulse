import type { Metadata } from "next";
import { Geist_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

import { Providers } from "@/components/providers";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});
const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// metadataBase makes relative OG/canonical URLs resolve absolutely (Next
// warns in production builds without it). Override per environment with
// NEXT_PUBLIC_SITE_URL; default is the production deployment.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://classpulse-web.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ClassPulse — attendance your teachers will actually submit",
    template: "%s · ClassPulse",
  },
  description:
    "School attendance for schools and tuition centres: 15-minute setup, roll call in seconds on any phone, dashboards and audit-ready reports.",
  applicationName: "ClassPulse",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
