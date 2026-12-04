/**
 * Content-Security-Policy con nonce por petición (la genera `src/proxy.ts`).
 *
 * Modo con `CSP_MODE`:
 * - `report-only` (por defecto): el navegador solo reporta a `/api/csp-report`.
 * - `enforce`: el navegador bloquea lo que no cumpla.
 * - `off`: sin CSP.
 *
 * Next 16 lee el nonce de la cabecera de la petición (también en Report-Only)
 * y lo aplica a sus propios scripts; los scripts inline propios deben usar el
 * nonce (ver `src/app/layout.tsx`).
 */

export type CspMode = "report-only" | "enforce" | "off";

export const CSP_REPORT_PATH = "/api/csp-report";

export function resolveCspMode(raw: string | undefined): CspMode {
  const value = raw?.trim().toLowerCase();
  if (value === "enforce" || value === "off") return value;
  return "report-only";
}

export function cspHeaderName(mode: Exclude<CspMode, "off">): string {
  return mode === "enforce"
    ? "Content-Security-Policy"
    : "Content-Security-Policy-Report-Only";
}

/** Nonce aleatorio en base64 (Web Crypto: funciona en el runtime del proxy). */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** Origen (`https://host[:puerto]`) de una URL, o `null` si no es válida. */
function originOf(url: string | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    const { protocol, host } = new URL(url.trim());
    if (protocol !== "http:" && protocol !== "https:") return null;
    return `${protocol}//${host}`;
  } catch {
    return null;
  }
}

/** http(s) → ws(s): SockJS usa WebSocket contra el mismo host cuando puede. */
function websocketVariant(origin: string): string {
  return origin.replace(/^http/, "ws");
}

/** Hosts de imágenes remotas (mismos que `images.remotePatterns`). */
const REMOTE_IMAGE_SOURCES = [
  "https://images.unsplash.com",
  "https://cdn.platolisto.com",
  "https://*.r2.cloudflarestorage.com",
];

/** Embeds de Google Maps en las landings (`mapsEmbedSrc`). */
const FRAME_SOURCES = ["https://www.google.com", "https://maps.google.com"];

export function buildCsp(options: {
  nonce: string;
  isDev: boolean;
  apiUrl?: string;
  wsUrl?: string;
  /** Solo con CSP aplicada sobre HTTPS (en Report-Only se ignora). */
  upgradeInsecureRequests?: boolean;
}): string {
  const backendOrigins = [
    ...new Set(
      [originOf(options.apiUrl), originOf(options.wsUrl)].filter(
        (o): o is string => o !== null,
      ),
    ),
  ];
  const connectSources = backendOrigins.flatMap((o) => [o, websocketVariant(o)]);

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'strict-dynamic': lo que carguen los scripts con nonce también es válido.
    // En desarrollo React usa eval para reconstruir errores del servidor.
    "script-src": [
      "'self'",
      `'nonce-${options.nonce}'`,
      "'strict-dynamic'",
      ...(options.isDev ? ["'unsafe-eval'"] : []),
    ],
    // Estilos inline (atributos style de React): riesgo bajo frente a scripts.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      ...REMOTE_IMAGE_SOURCES,
      ...backendOrigins,
    ],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...connectSources,
      ...(options.isDev ? ["ws:"] : []),
    ],
    "frame-src": FRAME_SOURCES,
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "report-uri": [CSP_REPORT_PATH],
  };

  const parts = Object.entries(directives).map(
    ([name, values]) => `${name} ${values.join(" ")}`,
  );
  if (options.upgradeInsecureRequests) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}
