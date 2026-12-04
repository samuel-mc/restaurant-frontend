import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_TOKEN_COOKIE } from "@/lib/auth-cookie";
import {
  extractRoleFromToken,
  isTokenExpired,
  redirectIfRoleForbidden,
  STAFF_LOGIN_PATH,
} from "@/lib/jwt-payload";
import {
  buildCsp,
  cspHeaderName,
  generateNonce,
  resolveCspMode,
} from "@/lib/csp";

/**
 * Dominio raíz de la plataforma. En desarrollo se usa `localhost`; en producción
 * define NEXT_PUBLIC_ROOT_DOMAIN (ej. "tusass.com") para que los subdominios se
 * resuelvan correctamente.
 */
const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "").toLowerCase();

/**
 * Solo confiar en `x-forwarded-host` cuando el reverse proxy lo sobrescribe.
 * Sin esto, un cliente podría falsificar el tenant vía cabecera.
 * En Render/Vercel/nginx: TRUST_FORWARDED_HOST=true
 */
const TRUST_FORWARDED_HOST =
  process.env.TRUST_FORWARDED_HOST === "true" ||
  process.env.TRUST_FORWARDED_HOST === "1";

/**
 * Cabecera interna con la que el proxy propaga el tenant resuelto a los
 * Server Components (leíble con `headers()` desde `src/app/(admin)/**`).
 * No confundir con `X-Tenant`, que es la cabecera hacia el backend Spring Boot.
 */
export const TENANT_HEADER = "x-tenant-slug";

/** Subdominios reservados que NO representan a un restaurante (tenant). */
const RESERVED_SUBDOMAINS = new Set(["www", "app"]);

/**
 * Extrae el subdominio (tenant) del host de la petición.
 * Devuelve `null` cuando la petición apunta al dominio principal o a un
 * subdominio reservado, casos en los que se sirve la landing (grupo `(marketing)`).
 */
function extractSubdomain(host: string): string | null {
  const hostname = host.split(":")[0].toLowerCase();

  // Desarrollo local: mario.localhost -> "mario"
  if (hostname.endsWith(".localhost")) {
    const sub = hostname.slice(0, -".localhost".length);
    return sub && !RESERVED_SUBDOMAINS.has(sub) ? sub : null;
  }

  // Producción: mario.tusass.com -> "mario"
  if (ROOT_DOMAIN && hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    const sub = hostname.slice(0, -(ROOT_DOMAIN.length + 1));
    return sub && !RESERVED_SUBDOMAINS.has(sub) ? sub : null;
  }

  return null;
}

/** Host efectivo: `Host` por defecto; `x-forwarded-host` solo si se confía en el proxy. */
function resolveRequestHost(request: NextRequest): string {
  const hostHeader = request.headers.get("host") ?? "";
  if (!TRUST_FORWARDED_HOST) {
    return hostHeader;
  }
  const forwarded = request.headers.get("x-forwarded-host");
  if (!forwarded) {
    return hostHeader;
  }
  // Proxies pueden enviar lista; tomamos el primero.
  return forwarded.split(",")[0]?.trim() || hostHeader;
}

function clearAdminCookie(response: NextResponse): void {
  response.cookies.set({
    name: ADMIN_TOKEN_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

const CSP_MODE = resolveCspMode(process.env.CSP_MODE);

/** Cabecera interna con el nonce de la petición (la lee `src/app/layout.tsx`). */
export const NONCE_HEADER = "x-nonce";

/**
 * Envuelve el enrutamiento por tenant y añade la CSP con un nonce nuevo por
 * petición. El nonce viaja en la petición (para que Next y el layout lo usen)
 * y la política en la respuesta (para el navegador).
 */
export function proxy(request: NextRequest): NextResponse {
  const requestHeaders = new Headers(request.headers);
  // Nunca aceptar estas cabeceras del cliente.
  requestHeaders.delete(TENANT_HEADER);
  requestHeaders.delete(NONCE_HEADER);

  let csp: { name: string; value: string } | null = null;
  if (CSP_MODE !== "off") {
    const nonce = generateNonce();
    csp = {
      name: cspHeaderName(CSP_MODE),
      value: buildCsp({
        nonce,
        isDev: process.env.NODE_ENV === "development",
        apiUrl: process.env.NEXT_PUBLIC_API_URL,
        wsUrl: process.env.NEXT_PUBLIC_WS_URL,
        upgradeInsecureRequests:
          CSP_MODE === "enforce" && request.nextUrl.protocol === "https:",
      }),
    };
    requestHeaders.set(NONCE_HEADER, nonce);
    requestHeaders.set(csp.name, csp.value);
  }

  const response = routeRequest(request, requestHeaders);
  if (csp) response.headers.set(csp.name, csp.value);
  return response;
}

function routeRequest(
  request: NextRequest,
  requestHeaders: Headers,
): NextResponse {
  const { pathname } = request.nextUrl;

  // Backoffice global: sin resolución de tenant ni cabecera x-tenant-slug.
  if (pathname === "/superadmin" || pathname.startsWith("/superadmin/")) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const host = resolveRequestHost(request);
  const subdomain = extractSubdomain(host);

  // Dominio principal (localhost / tusass.com): landing global de `(marketing)`.
  if (!subdomain) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Propaga el tenant resuelto a los Server Components mediante una cabecera
  // interna. Imprescindible para la zona admin, cuyas rutas no llevan `[tenant]`.
  requestHeaders.set(TENANT_HEADER, subdomain);

  // Zona privada: `/admin/*` ya vive en el route group `(admin)`.
  // Mantenemos la URL tal cual e inyectamos el contexto del tenant por cabecera.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const isAuthEntry =
      pathname === "/admin/login" ||
      pathname.startsWith("/admin/login/") ||
      pathname === "/admin/impersonate" ||
      pathname.startsWith("/admin/impersonate/");

    if (!isAuthEntry && pathname.startsWith("/admin/dashboard")) {
      const token = request.cookies.get(ADMIN_TOKEN_COOKIE)?.value?.trim();

      // Sin sesión o JWT expirado → login de personal (cambio de turno).
      if (!token || isTokenExpired(token)) {
        const url = request.nextUrl.clone();
        url.pathname = STAFF_LOGIN_PATH;
        const response = NextResponse.redirect(url);
        if (token) clearAdminCookie(response);
        return response;
      }

      const role = extractRoleFromToken(token);
      const forbiddenRedirect = redirectIfRoleForbidden(role, pathname);
      if (forbiddenRedirect && forbiddenRedirect !== pathname) {
        const url = request.nextUrl.clone();
        url.pathname = forbiddenRedirect;
        return NextResponse.redirect(url);
      }
    }

    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  // Zona pública: rewrite interno e invisible hacia `(public)/[tenant]/...`.
  // "/" -> "/mario", "/menu" -> "/mario/menu", etc.
  const url = request.nextUrl.clone();
  url.pathname = `/${subdomain}${pathname === "/" ? "" : pathname}`;

  return NextResponse.rewrite(url, {
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: [
    /*
     * Aplica a todas las rutas EXCEPTO:
     * - api            (rutas de API internas)
     * - _next/static   (assets de build)
     * - _next/image    (optimización de imágenes)
     * - favicon.ico, robots.txt, sitemap.xml (archivos de metadata)
     * Esto evita bucles de rewrite y que el proxy bloquee CSS/JS/imágenes.
     */
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
