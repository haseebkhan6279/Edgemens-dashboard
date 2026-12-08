import type { Metadata, Viewport } from "next";
import { Noto_Nastaliq_Urdu, Poppins } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const nastaliq = Noto_Nastaliq_Urdu({ variable: "--font-nastaliq", subsets: ["arabic"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  title: "Cutting Shop – Salon Manager",
  description: "Bookings, POS, payments, workers and reports for your barber shop",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Cutting Shop", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f9fafb" }, { media: "(prefers-color-scheme: dark)", color: "#0c111d" }],
};

// Applies saved theme + language before paint (no flash).
const boot = `try{var s=JSON.parse(localStorage.getItem('cutting-ui')||'{}').state||{};var h=document.documentElement;if(s.theme==='dark')h.classList.add('dark');if(s.lang==='ur'){h.lang='ur';h.dir='rtl';}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning className={`${poppins.variable} ${nastaliq.variable} antialiased`}>
      <head><script dangerouslySetInnerHTML={{ __html: boot }} /></head>
      <body className="min-h-dvh"><Providers>{children}</Providers></body>
    </html>
  );
}
