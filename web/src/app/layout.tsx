import type { Metadata, Viewport } from "next";
import { Nav } from "@/components/Nav";
import { SessionProvider } from "@/components/session";
import "./globals.css";

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Skillyard", statusBarStyle: "default" },
  title: "Skillyard · hire local talent in Jamaica",
  description:
    "A concept services marketplace: find designers, photographers, tutors, tradespeople and more, with payments held safely until the work is approved.",
};

export const viewport: Viewport = { themeColor: "#059669" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <SessionProvider>
          <Nav />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
            Skillyard is a portfolio concept. Designed and Developed by Tajé Pierre André Thomas. People, services and
            payments here are made up, and no real money moves.
          </footer>
        </SessionProvider>
      </body>
    </html>
  );
}
