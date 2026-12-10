import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kaiso-Ink",
  description: "A calm daily sitting and writing habit, with a parent beside the child.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="copy">© {new Date().getFullYear()} Kaiso-Ink. All rights reserved. Stories, prompts and parent guidance are for use inside this app only and may not be copied or shared. Only the child's worksheet and artwork pages may be printed for your own family.</footer>
      </body>
    </html>
  );
}
