import type { Metadata } from "next";
import "./globals.css";

import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { MotionController } from "@/components/motion/motion-controller";

export const metadata: Metadata = {
  title: {
    default: "Northbook — Personal Finance, Refined",
    template: "%s — Northbook",
  },
  description:
    "Track spending, budget by category, and watch your savings goals come together — all in one calm, fast dashboard.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <MotionController />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
