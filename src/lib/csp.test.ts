import { describe, expect, it } from "vitest";
import { buildCsp, cspHeaderName, generateNonce, resolveCspMode } from "./csp";

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp.split("; ").map((part) => {
      const [name, ...values] = part.split(" ");
      return [name, values];
    }),
  );
}

describe("resolveCspMode", () => {
  it("por defecto report-only", () => {
    expect(resolveCspMode(undefined)).toBe("report-only");
    expect(resolveCspMode("cualquiera")).toBe("report-only");
  });

  it("acepta enforce y off", () => {
    expect(resolveCspMode(" ENFORCE ")).toBe("enforce");
    expect(resolveCspMode("off")).toBe("off");
  });

  it("nombre de cabecera según modo", () => {
    expect(cspHeaderName("enforce")).toBe("Content-Security-Policy");
    expect(cspHeaderName("report-only")).toBe("Content-Security-Policy-Report-Only");
  });
});

describe("generateNonce", () => {
  it("es base64 de 16 bytes y distinto cada vez", () => {
    const a = generateNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(generateNonce()).not.toBe(a);
  });
});

describe("buildCsp", () => {
  const base = {
    nonce: "abc123",
    isDev: false,
    apiUrl: "https://api.platolistoapp.com/",
    wsUrl: "https://api.platolistoapp.com/ws-orders",
  };

  it("scripts solo con nonce: sin unsafe-inline ni unsafe-eval en prod", () => {
    const d = directives(buildCsp(base));
    expect(d.get("script-src")).toEqual([
      "'self'",
      "'nonce-abc123'",
      "'strict-dynamic'",
    ]);
  });

  it("permite el backend por HTTPS y WSS (SockJS), sin duplicados", () => {
    const d = directives(buildCsp(base));
    expect(d.get("connect-src")).toEqual([
      "'self'",
      "https://api.platolistoapp.com",
      "wss://api.platolistoapp.com",
    ]);
  });

  it("bloquea objetos, iframes ajenos y reporta", () => {
    const d = directives(buildCsp(base));
    expect(d.get("object-src")).toEqual(["'none'"]);
    expect(d.get("frame-ancestors")).toEqual(["'none'"]);
    expect(d.get("report-uri")).toEqual(["/api/csp-report"]);
  });

  it("desarrollo: unsafe-eval y ws: para HMR", () => {
    const d = directives(buildCsp({ ...base, isDev: true }));
    expect(d.get("script-src")).toContain("'unsafe-eval'");
    expect(d.get("connect-src")).toContain("ws:");
  });

  it("upgrade-insecure-requests solo si se pide", () => {
    expect(buildCsp(base)).not.toContain("upgrade-insecure-requests");
    expect(buildCsp({ ...base, upgradeInsecureRequests: true })).toMatch(
      /; upgrade-insecure-requests$/,
    );
  });

  it("ignora URLs inválidas del backend", () => {
    const d = directives(buildCsp({ ...base, apiUrl: "no es url", wsUrl: undefined }));
    expect(d.get("connect-src")).toEqual(["'self'"]);
  });
});
