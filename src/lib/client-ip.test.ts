import { describe, expect, it } from "vitest";
import {
  buildForwardedClientIpHeaders,
  clientIpFromHeaders,
  FORWARDED_CLIENT_IP_HEADER,
  PROXY_TOKEN_HEADER,
} from "./client-ip";

const TOKEN = "0123456789abcdef0123456789abcdef";

describe("clientIpFromHeaders", () => {
  it("prefiere x-real-ip", () => {
    const h = new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" });
    expect(clientIpFromHeaders(h)).toBe("203.0.113.7");
  });

  it("usa el primer valor de x-forwarded-for como respaldo", () => {
    const h = new Headers({ "x-forwarded-for": "2001:db8::1, 10.0.0.1" });
    expect(clientIpFromHeaders(h)).toBe("2001:db8::1");
  });

  it("descarta valores que no son IP", () => {
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "evil key" }))).toBeNull();
    expect(clientIpFromHeaders(new Headers())).toBeNull();
  });
});

describe("buildForwardedClientIpHeaders", () => {
  it("adjunta token e IP cuando hay token", () => {
    const h = new Headers({ "x-real-ip": "203.0.113.7" });
    expect(buildForwardedClientIpHeaders(h, TOKEN)).toEqual({
      [PROXY_TOKEN_HEADER]: TOKEN,
      [FORWARDED_CLIENT_IP_HEADER]: "203.0.113.7",
    });
  });

  it("no envía nada sin token configurado", () => {
    const h = new Headers({ "x-real-ip": "203.0.113.7" });
    expect(buildForwardedClientIpHeaders(h, undefined)).toEqual({});
    expect(buildForwardedClientIpHeaders(h, "  ")).toEqual({});
  });

  it("no envía el token si no hay IP válida", () => {
    expect(buildForwardedClientIpHeaders(new Headers(), TOKEN)).toEqual({});
  });
});
