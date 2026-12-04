"use client";

import { RouteError } from "@/components/route-error";

/** Respaldo para cualquier ruta sin un `error.tsx` más específico. */
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <RouteError
      error={error}
      retry={retry}
      fullScreen
      home={{ href: "/", label: "Ir al inicio" }}
    />
  );
}
