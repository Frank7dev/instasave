import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "InstaSave — ذخیره محتوای مجاز", template: "%s | InstaSave" },
  description: "ابزار سبک و امن برای بررسی و مدیریت لینک محتوای مجاز اینستاگرام.",
  applicationName: "InstaSave",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icon-180.png" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "InstaSave" },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#090d19" }, { media: "(prefers-color-scheme: light)", color: "#f4f6fb" }],
  width: "device-width",
  initialScale: 1,
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}
