/**
 * Consulta pública del perfil de marca del restaurante (Server Components).
 */

import { cache } from "react";
import type { RestaurantProfile, RestaurantProfileResponse } from "@/types/api";
import { toRestaurantProfile } from "@/lib/restaurant-profile-mapper";
import { resolveTenantSlug } from "@/lib/tenant";
import { apiClient, ApiError } from "@/services/apiClient";

const TENANT_HEADER = "X-Tenant";
const PUBLIC_PROFILE_PATH = "/api/v1/restaurants/profile";

/**
 * Perfil público del tenant (identidad + módulos activos).
 * No requiere JWT; solo `X-Tenant`.
 */
export async function getPublicRestaurantProfile(
  tenantSlug: string,
): Promise<RestaurantProfile> {
  return loadPublicRestaurantProfile(resolveTenantSlug(tenantSlug));
}

/**
 * Una sola petición por render: `generateMetadata` y la página piden el mismo
 * perfil. Sin esto, con el backend dormido, se esperan dos timeouts seguidos.
 * (La memoización automática de `fetch` no aplica porque apiClient usa un
 * AbortSignal propio).
 */
const loadPublicRestaurantProfile = cache(
  async (slug: string): Promise<RestaurantProfile> => {
    try {
      const dto = await apiClient.get<RestaurantProfileResponse>(
        PUBLIC_PROFILE_PATH,
        {
          headers: { [TENANT_HEADER]: slug },
          cache: "no-store",
        },
      );
      recentFailures.delete(slug);
      return toRestaurantProfile(dto);
    } catch (error) {
      if (isTransientFailure(error)) markRecentFailure(slug);
      throw error;
    }
  },
);

/**
 * Fallos transitorios recientes por tenant (timeout, red, 5xx).
 *
 * Cuando la página falla, Next vuelve a ejecutar `generateMetadata` para
 * renderizar `error.tsx`, fuera de la caché del primer render: sin esto el
 * comensal espera un segundo timeout completo. Solo lo consulta la variante
 * tolerante; el cuerpo de la página siempre reintenta.
 */
const RECENT_FAILURE_TTL_MS = 10_000;
const MAX_TRACKED_FAILURES = 500;
const recentFailures = new Map<string, number>();

function isTransientFailure(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.isNetworkError || error.status >= 500)
  );
}

function markRecentFailure(slug: string): void {
  if (recentFailures.size >= MAX_TRACKED_FAILURES) recentFailures.clear();
  recentFailures.set(slug, Date.now());
}

function failedRecently(slug: string): boolean {
  const at = recentFailures.get(slug);
  if (at === undefined) return false;
  if (Date.now() - at > RECENT_FAILURE_TTL_MS) {
    recentFailures.delete(slug);
    return false;
  }
  return true;
}

/**
 * Para el cuerpo de las páginas públicas: `null` solo si el restaurante no
 * existe o está suspendido (404). Ante timeout, red o 5xx lanza el error para
 * que lo capture `error.tsx` y el comensal pueda reintentar, en vez de ver
 * "restaurante no disponible" mientras el backend despierta.
 *
 * @throws {ApiError} Cualquier fallo distinto de 404.
 */
export async function findPublicRestaurantProfile(
  tenantSlug: string,
): Promise<RestaurantProfile | null> {
  try {
    return await getPublicRestaurantProfile(tenantSlug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Variante tolerante: si el backend falla, devuelve `null`
 * (la UI cae a defaults / config estática). Úsala solo donde un fallback es
 * correcto (metadatos, marca del login); en el cuerpo de páginas públicas usa
 * {@link findPublicRestaurantProfile}.
 */
export async function getPublicRestaurantProfileOrNull(
  tenantSlug: string,
): Promise<RestaurantProfile | null> {
  try {
    const slug = resolveTenantSlug(tenantSlug);
    // El backend acaba de fallar para este tenant: no esperar otro timeout.
    if (failedRecently(slug)) return null;
    return await loadPublicRestaurantProfile(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    console.error("No se pudo cargar el perfil público del restaurante", error);
    return null;
  }
}
