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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Nunito+Sans:wght@600;700;800&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#F8F7F0] text-[#24352D] antialiased">
        {children}
      </body>
    </html>
  );
}
