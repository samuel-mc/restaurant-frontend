/**
 * Resume reportes de CSP en líneas cortas para los logs.
 *
 * Formatos: `report-uri` envía `{ "csp-report": {...} }` (application/csp-report);
 * la Reporting API envía `[{ type: "csp-violation", body: {...} }]`.
 * Solo se registran la ruta del documento (sin query: puede llevar tokens) y el
 * origen del recurso bloqueado.
 */

type Fields = Record<string, unknown>;

const MAX_LINES = 20;

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function pathOnly(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url.split("?")[0]?.slice(0, 120) ?? "";
  }
}

function blockedSource(url: string): string {
  if (!url) return "?";
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    // "inline", "eval", "data", etc.
    return url.slice(0, 60);
  }
}

function line(fields: Fields): string {
  const directive =
    str(fields["effective-directive"]) ||
    str(fields.effectiveDirective) ||
    str(fields["violated-directive"]) ||
    "?";
  const blocked = blockedSource(
    str(fields["blocked-uri"]) || str(fields.blockedURL),
  );
  const page = pathOnly(str(fields["document-uri"]) || str(fields.documentURL));
  const disposition = str(fields.disposition) || "report";
  return `${disposition} ${directive} bloqueó ${blocked} en ${page || "?"}`;
}

export function summarizeCspReport(body: unknown): string[] {
  if (Array.isArray(body)) {
    return body
      .slice(0, MAX_LINES)
      .filter(
        (r): r is { type: string; body: Fields } =>
          !!r && typeof r === "object" && (r as Fields).type === "csp-violation",
      )
      .map((r) => line(r.body ?? {}));
  }
  if (body && typeof body === "object" && "csp-report" in body) {
    const report = (body as Fields)["csp-report"];
    return report && typeof report === "object" ? [line(report as Fields)] : [];
  }
  return [];
}
