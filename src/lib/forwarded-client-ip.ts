/**
 * Cabeceras para reenviar la IP real del usuario al backend.
 * SOLO servidor: lee INTERNAL_PROXY_TOKEN, que nunca debe llegar al navegador.
 */

import "server-only";
import { headers } from "next/headers";
import { buildForwardedClientIpHeaders } from "@/lib/client-ip";

/** Para Route Handlers: a partir de la petición entrante. */
export function forwardedClientIpHeadersFrom(
  request: Request,
): Record<string, string> {
  return buildForwardedClientIpHeaders(
    request.headers,
    process.env.INTERNAL_PROXY_TOKEN,
  );
}

/** Para Server Components: a partir de la petición en curso. */
export async function getForwardedClientIpHeaders(): Promise<
  Record<string, string>
> {
  return buildForwardedClientIpHeaders(
    await headers(),
    process.env.INTERNAL_PROXY_TOKEN,
  );
}
