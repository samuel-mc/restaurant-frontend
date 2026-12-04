"use client";

/**
 * UI compartida para los `error.tsx` de la app.
 *
 * En producción Next no envía el mensaje de errores de Server Components (solo
 * un `digest`), así que el texto es genérico y orientado a reintentar: la causa
 * más común es que el backend esté despertando (Render free).
 */

import Link from "next/link";
import { useEffect } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

export interface RouteErrorProps {
  error: unknown;
  retry: () => void;
  title?: string;
  description?: string;
  /** Enlace secundario (p. ej. volver al inicio). */
  home?: { href: string; label: string };
  /** Ocupa toda la pantalla (páginas públicas) o se adapta al contenedor (paneles). */
  fullScreen?: boolean;
}

function errorDigest(error: unknown): string | null {
  if (error && typeof error === "object" && "digest" in error) {
    const digest = (error as { digest?: unknown }).digest;
    return typeof digest === "string" && digest.length > 0 ? digest : null;
  }
  return null;
}

export function RouteError({
  error,
  retry,
  title = "No pudimos cargar esta página",
  description = "Es posible que el servicio esté iniciando. Espera unos segundos e intenta de nuevo.",
  home,
  fullScreen = false,
}: RouteErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = errorDigest(error);

  return (
    <main
      role="alert"
      className={`mx-auto flex w-full max-w-lg flex-col items-center justify-center gap-6 px-6 text-center ${
        fullScreen ? "min-h-screen py-16" : "py-24"
      }`}
    >
      <div
        aria-hidden
        className="flex size-16 items-center justify-center rounded-2xl bg-secondary text-muted-foreground"
      >
        <TriangleAlert className="size-8 stroke-[1.5]" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="max-w-sm text-sm leading-relaxed text-foreground/65">
          {description}
        </p>
      </div>
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
        >
          <RefreshCw aria-hidden className="size-4" />
          Intentar de nuevo
        </button>
        {home ? (
          <Link
            href={home.href}
            className="inline-flex min-h-11 items-center rounded-lg px-4 py-2.5 text-sm font-medium text-foreground/70 underline-offset-4 hover:underline"
          >
            {home.label}
          </Link>
        ) : null}
      </div>
      {digest ? (
        <p className="text-xs text-foreground/40">Código de referencia: {digest}</p>
      ) : null}
    </main>
  );
}
