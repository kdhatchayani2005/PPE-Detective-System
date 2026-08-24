import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/useAuth";

export const metadata: Metadata = {
  title: {
    default:  "PPE Shield – AI Workplace Safety Monitor",
    template: "%s | PPE Shield",
  },
  description:
    "Real-time AI-powered PPE detection and workplace safety monitoring system. " +
    "Detects helmets, gloves, boots, jackets, and goggles using YOLOv8.",
  keywords: ["PPE", "safety", "YOLOv8", "AI", "workplace", "monitoring", "detection"],
  authors: [{ name: "PPE Shield Team" }],
};

export const viewport: Viewport = {
  themeColor: "#080c18",
  width:      "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
