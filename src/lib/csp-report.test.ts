import { describe, expect, it } from "vitest";
import { summarizeCspReport } from "./csp-report";

describe("summarizeCspReport", () => {
  it("formato report-uri, sin query del documento", () => {
    const lines = summarizeCspReport({
      "csp-report": {
        "document-uri": "https://demo.platolistoapp.com/orders/1?token=secreto",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://evil.example/x.js?a=1",
        disposition: "report",
      },
    });
    expect(lines).toEqual([
      "report script-src-elem bloqueó https://evil.example en /orders/1",
    ]);
    expect(lines[0]).not.toContain("secreto");
  });

  it("formato Reporting API (lista)", () => {
    const lines = summarizeCspReport([
      {
        type: "csp-violation",
        body: {
          documentURL: "https://demo.platolistoapp.com/menu",
          effectiveDirective: "script-src-elem",
          blockedURL: "inline",
          disposition: "enforce",
        },
      },
      { type: "deprecation", body: {} },
    ]);
    expect(lines).toEqual(["enforce script-src-elem bloqueó inline en /menu"]);
  });

  it("ignora cuerpos desconocidos", () => {
    expect(summarizeCspReport({ foo: 1 })).toEqual([]);
    expect(summarizeCspReport(null)).toEqual([]);
  });
});
