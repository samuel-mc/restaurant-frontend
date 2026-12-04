import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { landingFontVariables } from "@/lib/fonts";
import { isQa } from "@/lib/app-env";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme";
import { ThemeSync } from "@/components/theme-sync";
import "./globals.css";

const qa = isQa();

export const metadata: Metadata = {
  title: qa ? "PlatoListo (QA)" : "PlatoListo",
  description: "SaaS multi-tenant para restaurantes: menú digital y gestión.",
  icons: {
    icon: [{ url: "/brand/pl_favicon.png", type: "image/png" }],
    apple: [{ url: "/brand/pl_favicon.png", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Nonce de la CSP (lo genera src/proxy.ts). Leer headers() hace que todas
  // las páginas se rendericen por petición, requisito para usar nonces.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="es" className={landingFontVariables} suppressHydrationWarning>
      <head>
        {/* THEME_BOOTSTRAP_SCRIPT es una constante estática de compilación (tema dark),
            sin datos de usuario; por eso se permite dangerouslySetInnerHTML. */}
        <script
          nonce={nonce}
          /* eslint-disable-next-line react/no-danger */
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
