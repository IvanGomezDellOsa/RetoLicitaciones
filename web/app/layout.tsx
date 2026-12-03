import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { SCRIPT_IDIOMA } from "@/components/IdiomaToggle";

export const metadata: Metadata = {
  title: "Licitaciones de software, web e IA · 24/11/2026",
  description:
    "Licitaciones de desarrollo web, software e inteligencia artificial publicadas en España el 24/11/2026 por debajo de 70.000 € sin IVA, con los cuatro bloques de cada pliego citados.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-idioma="es" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_IDIOMA }} />
      </head>
      <body>
        <a className="skip" href="#main">Saltar al contenido</a>
        {children}
      </body>
    </html>
  );
}
