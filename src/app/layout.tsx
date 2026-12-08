import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Actualizador ERC Precursoras | CAC",
  description:
    "Herramienta privada 100% en navegador para actualizar el reporte ERC Precursoras desde Reporte de Motivo CSV.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
