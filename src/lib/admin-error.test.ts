import { describe, expect, it } from "vitest";
import { ApiError } from "@/services/apiClient";
import { getAdminErrorMessage } from "./admin-error";

function apiError(status: number, message: string): ApiError {
  return new ApiError({ message, status, statusText: "", url: "/api/admin/x" });
}

describe("getAdminErrorMessage", () => {
  it("muestra el mensaje del BFF cuando el backend está iniciando (504)", () => {
    const msg =
      "El servidor tardó demasiado en responder. Puede estar iniciando; intenta de nuevo en unos segundos. Antes de repetir la acción, verifica si el cambio ya se guardó.";
    expect(getAdminErrorMessage(apiError(504, msg), "fallback")).toBe(msg);
  });

  it("usa un texto propio si el 503 trae un mensaje técnico", () => {
    expect(
      getAdminErrorMessage(apiError(503, "No se pudo conectar con el backend (http://x)."), "fallback"),
    ).toMatch(/iniciando/);
  });

  it("mantiene el mensaje genérico para otros 5xx", () => {
    expect(getAdminErrorMessage(apiError(500, "NullPointerException"), "fallback")).toMatch(
      /no respondió bien/,
    );
  });
});
