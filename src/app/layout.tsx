// Define el idioma, las fuentes y el proveedor de temas compartidos por todas las rutas de Casebook.

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { PRODUCT_DESCRIPTOR, PRODUCT_NAME, PRODUCT_TAGLINE } from "@/lib/brand";
import "./globals.css";

// Next.js prepara las fuentes y deja sus variables disponibles en todas las páginas.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: PRODUCT_NAME,
  title: { default: PRODUCT_NAME, template: "%s | " + PRODUCT_NAME },
  description: PRODUCT_DESCRIPTOR + ". " + PRODUCT_TAGLINE + " Espacio de trabajo para la gestión jurídica.",
};

// Aquí se define el idioma de toda la aplicación. La traducción automática puede modificar el HTML antes de que React lo conecte.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      translate="no"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
