"use client";

import { RouteError } from "@/components/route-error";

/** Se muestra dentro del layout del panel: la navegación sigue disponible. */
export default function DashboardError({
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
      title="No pudimos cargar esta sección"
      home={{ href: "/admin/dashboard", label: "Ir al inicio del panel" }}
    />
  );
}
