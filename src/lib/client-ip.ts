/**
 * Reenvío de la IP real del usuario hacia Spring Boot en llamadas server-side.
 *
 * Cuando Next.js llama al backend desde el servidor (Server Components o rutas
 * BFF), el backend ve la IP de Vercel, compartida por todos los usuarios: los
 * rate limits por IP se agotarían para todos a la vez. El backend solo acepta
 * `X-PL-Client-IP` si llega junto con `X-PL-Proxy-Token` = INTERNAL_PROXY_TOKEN.
 *
 * Funciones puras (sin `server-only`) para poder probarlas; el acceso al
 * secreto vive en `forwarded-client-ip.ts`.
 */

export const PROXY_TOKEN_HEADER = "X-PL-Proxy-Token";
export const FORWARDED_CLIENT_IP_HEADER = "X-PL-Client-IP";

const IP_LITERAL = /^[0-9A-Fa-f:.]{2,45}$/;

/**
 * IP del usuario según la plataforma de hosting. Vercel sobrescribe
 * `x-real-ip` y `x-forwarded-for` en cada petición entrante, así que el
 * navegador no puede falsificarlas.
 */
export function clientIpFromHeaders(headers: Headers): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = realIp || forwarded || "";
  return IP_LITERAL.test(ip) ? ip : null;
}

/** Cabeceras a adjuntar a la petición hacia el backend (vacío si falta token o IP). */
export function buildForwardedClientIpHeaders(
  incoming: Headers,
  proxyToken: string | undefined,
): Record<string, string> {
  const token = proxyToken?.trim();
  if (!token) return {};
  const ip = clientIpFromHeaders(incoming);
  if (!ip) return {};
  return {
    [PROXY_TOKEN_HEADER]: token,
    [FORWARDED_CLIENT_IP_HEADER]: ip,
  };
}
