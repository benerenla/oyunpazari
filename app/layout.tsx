import type { Metadata } from "next";
import "./globals.css";
import "./marketplace.css";
import "./identity.css";
export const metadata: Metadata = {
  title: "OyunPazarı | Oyunun bir sonraki seviyesi",
  description:
    "E-pin, oyun hesapları ve oyun paraları için oyuncuların buluşma noktası.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
