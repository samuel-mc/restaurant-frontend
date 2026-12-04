"use client";

import { RouteError } from "@/components/route-error";

export default function SuperAdminError({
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
      home={{ href: "/superadmin", label: "Ir al inicio de SuperAdmin" }}
    />
  );
}
