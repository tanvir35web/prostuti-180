import type { Metadata, Viewport } from "next";
import { Geist, Noto_Sans_Bengali } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import "./globals.css";

// ইংরেজি লেখা Geist-এ, বাংলা Noto Sans Bengali-তে
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const bengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bn" });

export const metadata: Metadata = {
  title: "চাকরি প্রস্তুতি",
  description: "১১-২০তম গ্রেড চাকরির পড়ার হিসাব",
  appleWebApp: { capable: true, title: "চাকরি প্রস্তুতি", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafb" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f14" },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={cn(geist.variable, bengali.variable)} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider delayDuration={200}>
            {children}
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
