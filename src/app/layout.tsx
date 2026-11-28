import type { Metadata } from "next";
import { Inter, Nunito_Sans } from "next/font/google";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const nunito = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito",
  weight: ["600", "700", "800"],
  display: "swap",
});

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
    <html lang="en" className={`${inter.variable} ${nunito.variable}`}>
      <body className="min-h-screen bg-[#F8F7F0] text-[#24352D] antialiased">
        {children}
      </body>
    </html>
  );
}
