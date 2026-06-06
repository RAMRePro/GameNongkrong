import type { Metadata, Viewport } from "next";
import { Nunito, Press_Start_2P } from "next/font/google";
import "./globals.css";

const body = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

const pixel = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-press",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NONGKRONG - Nongkrong Bareng Online",
  description:
    "Ruangan nongkrong pixel buat bareng temen. Jalan-jalan, kumpul di meja, main kartu seru. Tanpa akun, cukup link.",
  applicationName: "NONGKRONG",
  openGraph: {
    title: "NONGKRONG - Nongkrong Bareng Online",
    description: "Bikin ruangan, share link, kumpul, main kartu receh bareng temen.",
    type: "website",
  },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#C8895A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${body.variable} ${pixel.variable} h-full`}>
      <body className="min-h-full font-body text-ink antialiased">{children}</body>
    </html>
  );
}
