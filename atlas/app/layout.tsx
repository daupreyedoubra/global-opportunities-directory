import type { Metadata, Viewport } from "next";
import { ProgressProvider } from "@/components/progress-provider";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

export const metadata: Metadata = {
  title: "Atlas",
  description: "Learn the flags and capitals of Africa.",
  manifest: "/manifest.webmanifest",
  applicationName: "Atlas",
  appleWebApp: {
    capable: true,
    title: "Atlas",
    // Lets the app paint under the status bar on an iOS home screen.
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  formatDetection: { telephone: false },
  other: {
    // Next emits the standardised `mobile-web-app-capable`, but iOS Safari
    // still reads only the apple-prefixed one, and without it a home-screen
    // launch opens in a browser tab rather than standalone.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f4" },
    { media: "(prefers-color-scheme: dark)", color: "#14130f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ProgressProvider>{children}</ProgressProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
