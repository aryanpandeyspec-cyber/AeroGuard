import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "AEROGUARD — Your family's everyday air-protection companion",
  description:
    "AI-powered family environmental protection platform turning local air quality into practical household decisions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8F7F0] text-[#24352D] antialiased">
        {children}
      </body>
    </html>
  );
}
