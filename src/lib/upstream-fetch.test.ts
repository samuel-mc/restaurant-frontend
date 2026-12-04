import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchUpstream, upstreamFailureMessage } from "./upstream-fetch";

/** fetch que nunca responde y respeta el AbortSignal (simula backend dormido). */
function hangingFetch(_url: string, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fetchUpstream", () => {
  it("devuelve la respuesta del backend cuando contesta a tiempo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ ok: true }, { status: 201 })),
    );
    const result = await fetchUpstream("http://api/x", { method: "POST" });
    expect(result.ok).toBe(true);
    expect(result.response.status).toBe(201);
  });

  it("no convierte errores HTTP del backend en fallos de conexión", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "x" }, { status: 500 })),
    );
    const result = await fetchUpstream("http://api/x", { method: "GET" });
    expect(result.ok).toBe(true);
    expect(result.response.status).toBe(500);
  });

  it("responde 504 con Retry-After cuando el backend no contesta a tiempo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(hangingFetch));
    const result = await fetchUpstream(
      "http://api/x",
      { method: "GET" },
      { timeoutMs: 20 },
    );
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(504);
    expect(result.response.headers.get("Retry-After")).toBe("10");
    const body = await result.response.json();
    expect(body.code).toBe("UPSTREAM_TIMEOUT");
    expect(body.error).toMatch(/iniciando/);
  });

  it("responde 503 cuando no hay conexión con el backend", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    const result = await fetchUpstream("http://api/x", { method: "GET" });
    expect(result.ok).toBe(false);
    expect(result.response.status).toBe(503);
    expect((await result.response.json()).code).toBe("UPSTREAM_UNAVAILABLE");
  });
});

describe("upstreamFailureMessage", () => {
  it("advierte verificar el cambio cuando una escritura expira", () => {
    expect(upstreamFailureMessage("UPSTREAM_TIMEOUT", "PATCH")).toMatch(
      /verifica si el cambio ya se guardó/,
    );
  });

  it("no agrega la advertencia en lecturas ni en errores de conexión", () => {
    expect(upstreamFailureMessage("UPSTREAM_TIMEOUT", "GET")).not.toMatch(
      /verifica/,
    );
    expect(upstreamFailureMessage("UPSTREAM_UNAVAILABLE", "POST")).not.toMatch(
      /verifica/,
    );
  });
});
