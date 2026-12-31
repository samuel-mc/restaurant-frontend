/**
 * `fetch` del BFF hacia el backend con timeout y errores de red controlados.
 *
 * El backend (Render free) se apaga tras inactividad y el primer request puede
 * tardar 30-60 s en despertarlo. Sin esto, un proxy del BFF se queda colgado o
 * responde un 500 genérico. Aquí se traduce a 504/503 con un mensaje claro.
 */

import { NextResponse } from "next/server";

/** Timeout por defecto de una llamada del BFF al backend. */
export const UPSTREAM_TIMEOUT_MS = 20_000;

/** Segundos sugeridos al cliente antes de reintentar (cabecera Retry-After). */
const RETRY_AFTER_SECONDS = "10";

export type UpstreamErrorCode = "UPSTREAM_TIMEOUT" | "UPSTREAM_UNAVAILABLE";

export type UpstreamResult =
  | { ok: true; response: Response }
  | { ok: false; response: NextResponse };

function isSafeMethod(method: string | undefined): boolean {
  const m = (method ?? "GET").toUpperCase();
  return m === "GET" || m === "HEAD" || m === "OPTIONS";
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

/** Mensaje para el usuario según el tipo de fallo y si la operación escribía. */
export function upstreamFailureMessage(
  code: UpstreamErrorCode,
  method: string | undefined,
): string {
  const base =
    code === "UPSTREAM_TIMEOUT"
      ? "El servidor tardó demasiado en responder. Puede estar iniciando; intenta de nuevo en unos segundos."
      : "No se pudo conectar con el servidor. Intenta de nuevo en unos segundos.";
  if (code === "UPSTREAM_TIMEOUT" && !isSafeMethod(method)) {
    // Con timeout no sabemos si el backend alcanzó a aplicar el cambio.
    return `${base} Antes de repetir la acción, verifica si el cambio ya se guardó.`;
  }
  return base;
}

/** Respuesta JSON del BFF para un fallo de conexión con el backend. */
export function upstreamFailureResponse(
  code: UpstreamErrorCode,
  method: string | undefined,
): NextResponse {
  return NextResponse.json(
    { error: upstreamFailureMessage(code, method), code },
    {
      status: code === "UPSTREAM_TIMEOUT" ? 504 : 503,
      headers: { "Retry-After": RETRY_AFTER_SECONDS },
    },
  );
}

/**
 * Llama al backend con timeout. Nunca lanza: ante timeout o error de red
 * devuelve `{ ok: false, response }` listo para retornar desde el route handler.
 */
export async function fetchUpstream(
  url: string,
  init: RequestInit,
  { timeoutMs = UPSTREAM_TIMEOUT_MS }: { timeoutMs?: number } = {},
): Promise<UpstreamResult> {
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { ok: true, response };
  } catch (error) {
    const code: UpstreamErrorCode = isTimeoutError(error)
      ? "UPSTREAM_TIMEOUT"
      : "UPSTREAM_UNAVAILABLE";
    console.error(
      `[bff] ${init.method ?? "GET"} ${url} falló (${code}):`,
      error instanceof Error ? error.message : error,
    );
    return { ok: false, response: upstreamFailureResponse(code, init.method) };
  }
}
