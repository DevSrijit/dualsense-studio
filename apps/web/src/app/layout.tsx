import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ControllerProvider } from "@/lib/ds5/use-controller";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DualSense Studio — control your DualSense 5",
  description:
    "A free, open-source control surface for the PlayStation DualSense 5: lightbar, adaptive triggers, haptics, mic & player LEDs — tuned live in your browser.",
  applicationName: "DualSense Studio",
};

export const viewport: Viewport = {
  themeColor: "#1a1b26",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <ControllerProvider>
          <TooltipProvider delay={200}>{children}</TooltipProvider>
          <Toaster position="bottom-center" />
        </ControllerProvider>
      </body>
    </html>
  );
}
