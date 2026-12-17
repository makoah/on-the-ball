import type { Metadata, Viewport } from "next";
import "@fontsource/vt323/latin.css";
import "@fontsource/vt323/latin-ext.css";
import "@fontsource/jersey-10/latin.css";
import "@fontsource/jersey-10/latin-ext.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aftrap '94",
  description: "Voetbalmanager in de sfeer van 1994: opstelling, peptalks, transfers en wedstrijden met tekstcommentaar.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#16302a" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="nl"><body>{children}</body></html>;
}
