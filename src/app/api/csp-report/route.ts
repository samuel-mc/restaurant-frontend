/**
 * Recibe reportes de violaciones de la CSP (`report-uri` en src/lib/csp.ts) y
 * los deja en los logs del servidor (Vercel → Logs, buscar "[csp]").
 *
 * Sirve para afinar la política en modo Report-Only antes de aplicarla.
 * Público por diseño (lo llama el navegador): limita tamaño y no guarda nada.
 */

import { summarizeCspReport } from "@/lib/csp-report";

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request): Promise<Response> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  for (const line of summarizeCspReport(body)) {
    console.warn(`[csp] ${line}`);
  }
  return new Response(null, { status: 204 });
}
