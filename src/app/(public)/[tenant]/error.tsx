"use client";

import { RouteError } from "@/components/route-error";

/** Menú, website, seguimiento y login de staff del restaurante. */
export default function TenantError({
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
      title="No pudimos cargar el menú"
      description="El servicio puede estar iniciando. Espera unos segundos e intenta de nuevo; si el problema sigue, pide ayuda al personal."
    />
  );
}
