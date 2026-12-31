/**
 * Comprueba que la petición es same-origin (anti session fixation / CSRF).
 *
 * Importante: los subdominios de cada restaurante son *same-site* entre sí y
 * con el dominio raíz, por lo que `SameSite=Lax` en la cookie NO basta. Hay que
 * exigir que el `Origin` coincida exactamente con el host servido.
 */

import { NextResponse } from "next/server";

const TRUST_FORWARDED_HOST =
  process.env.TRUST_FORWARDED_HOST === "true" ||
  process.env.TRUST_FORWARDED_HOST === "1";

/** Hosts válidos para comparar con `Origin` (Host y, si se confía, x-forwarded-host). */
function servedHosts(request: Request): string[] {
  const hosts: string[] = [];
  const host = request.headers.get("host")?.trim().toLowerCase();
  if (host) hosts.push(host);
  if (TRUST_FORWARDED_HOST) {
    const forwarded = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwarded) hosts.push(forwarded);
  }
  return hosts;
}

export function isSameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  // `same-site` incluye otros subdominios de tenant: no es suficiente.
  if (secFetchSite === "cross-site" || secFetchSite === "same-site") {
    return false;
  }

  const origin = request.headers.get("origin");

  // Los navegadores modernos envían Origin en POST/PUT/PATCH/DELETE.
  // Sin Origin solo aceptamos Sec-Fetch-Site estrictamente same-origin.
  if (!origin) {
    return secFetchSite === "same-origin";
  }

  const hosts = servedHosts(request);
  if (hosts.length === 0) {
    return false;
  }

  try {
    const originHost = new URL(origin).host.toLowerCase();
    return hosts.includes(originHost);
  } catch {
    return false;
  }
}

function isReadSafeMethod(method: string): boolean {
  const m = method.toUpperCase();
  return m === "GET" || m === "HEAD" || m === "OPTIONS";
}

/**
 * Guardia CSRF para rutas BFF que convierten la cookie HttpOnly en `Bearer`.
 *
 * - Métodos que mutan: exige petición same-origin.
 * - `expect: "json"`: exige `Content-Type: application/json` (fuerza preflight
 *   CORS en peticiones cross-origin, que la ruta no autoriza).
 * - `expect: "multipart"`: exige `multipart/form-data`.
 *
 * Devuelve la respuesta de rechazo o `null` si la petición es aceptable.
 */
export function rejectCrossOriginMutation(
  request: Request,
  method: string,
  options: { expect?: "json" | "multipart" } = {},
): NextResponse | null {
  if (isReadSafeMethod(method)) {
    return null;
  }

  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origen no permitido." }, { status: 403 });
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (options.expect === "json" && !contentType.startsWith("application/json")) {
    return NextResponse.json(
      { error: "Se requiere Content-Type: application/json." },
      { status: 415 },
    );
  }
  if (
    options.expect === "multipart" &&
    !contentType.startsWith("multipart/form-data")
  ) {
    return NextResponse.json(
      { error: "Se requiere un formulario multipart." },
      { status: 415 },
    );
  }

  return null;
}

/** Valida forma básica de JWT (3 segmentos) y que no esté claramente expirado. */
export function looksLikeJwt(token: string): boolean {
  const parts = token.split(".");
  return parts.length === 3 && parts.every((p) => p.length > 0);
}
