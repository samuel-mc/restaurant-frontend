"use client";

/**
 * Último respaldo: reemplaza al layout raíz cuando éste falla, así que define
 * su propio <html>/<body> e importa los estilos globales. Se muestra en tema
 * claro: el modo oscuro depende de la clase `.dark` que pone el layout raíz.
 */

import "./globals.css";
import { RouteError } from "@/components/route-error";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        <title>PlatoListo · Error</title>
        <RouteError
          error={error}
          retry={retry}
          fullScreen
          home={{ href: "/", label: "Ir al inicio" }}
        />
      </body>
    </html>
  );
}
