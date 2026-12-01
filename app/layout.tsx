import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Instagram Image Optimizer | M-IA Studios",
  description:
    "Optimiza, recorta y adapta tus imágenes para Instagram, Stories, Reels y YouTube gratis y 100% en tu navegador. Creado por M-IA Studios.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className={`${inter.className} antialiased`}>{children}</body>
    </html>
  );
}
