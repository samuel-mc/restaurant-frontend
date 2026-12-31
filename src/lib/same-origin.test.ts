import { describe, expect, it } from "vitest";
import { isSameOriginRequest, rejectCrossOriginMutation } from "./same-origin";

const HOST = "mario.platolistoapp.com";

function req(
  headers: Record<string, string>,
  method = "POST",
): Request {
  return new Request(`https://${HOST}/api/admin/orders`, {
    method,
    headers: { host: HOST, ...headers },
  });
}

describe("isSameOriginRequest", () => {
  it("acepta Origin igual al host", () => {
    expect(
      isSameOriginRequest(req({ origin: `https://${HOST}`, "sec-fetch-site": "same-origin" })),
    ).toBe(true);
  });

  it("rechaza otro subdominio de tenant (same-site)", () => {
    expect(
      isSameOriginRequest(
        req({ origin: "https://evil.platolistoapp.com", "sec-fetch-site": "same-site" }),
      ),
    ).toBe(false);
  });

  it("rechaza same-site aunque falte Origin", () => {
    expect(isSameOriginRequest(req({ "sec-fetch-site": "same-site" }))).toBe(false);
  });

  it("acepta sin Origin solo si Sec-Fetch-Site es same-origin", () => {
    expect(isSameOriginRequest(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isSameOriginRequest(req({}))).toBe(false);
  });

  it("rechaza cross-site", () => {
    expect(
      isSameOriginRequest(req({ origin: "https://attacker.com", "sec-fetch-site": "cross-site" })),
    ).toBe(false);
  });
});

describe("rejectCrossOriginMutation", () => {
  it("deja pasar lecturas (GET) sin validar origen", () => {
    expect(
      rejectCrossOriginMutation(req({ origin: "https://attacker.com" }, "GET"), "GET"),
    ).toBeNull();
  });

  it("permite POST JSON same-origin", () => {
    const r = req({ origin: `https://${HOST}`, "content-type": "application/json" });
    expect(rejectCrossOriginMutation(r, "POST", { expect: "json" })).toBeNull();
  });

  it("bloquea POST text/plain desde subdominio hermano (CSRF same-site)", () => {
    const r = req({
      origin: "https://evil.platolistoapp.com",
      "sec-fetch-site": "same-site",
      "content-type": "text/plain",
    });
    expect(rejectCrossOriginMutation(r, "POST", { expect: "json" })?.status).toBe(403);
  });

  it("exige application/json cuando se espera JSON", () => {
    const r = req({ origin: `https://${HOST}`, "content-type": "text/plain" });
    expect(rejectCrossOriginMutation(r, "POST", { expect: "json" })?.status).toBe(415);
  });

  it("exige multipart cuando se espera formulario", () => {
    const ok = req(
      { origin: `https://${HOST}`, "content-type": "multipart/form-data; boundary=x" },
      "PUT",
    );
    expect(rejectCrossOriginMutation(ok, "PUT", { expect: "multipart" })).toBeNull();

    const bad = req({ origin: `https://${HOST}`, "content-type": "application/json" }, "PUT");
    expect(rejectCrossOriginMutation(bad, "PUT", { expect: "multipart" })?.status).toBe(415);
  });

  it("bloquea DELETE cross-origin sin cuerpo", () => {
    const r = req({ origin: "https://attacker.com" }, "DELETE");
    expect(rejectCrossOriginMutation(r, "DELETE")?.status).toBe(403);
  });
});
