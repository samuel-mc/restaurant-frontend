import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient } from "@/services/apiClient";
import {
  findPublicRestaurantProfile,
  getPublicRestaurantProfileOrNull,
} from "./publicRestaurantQueries";

function timeoutError(): ApiError {
  return new ApiError({
    message: "timeout",
    status: 0,
    statusText: "Timeout",
    url: "/api/v1/restaurants/profile",
  });
}

function notFoundError(): ApiError {
  return new ApiError({
    message: "not found",
    status: 404,
    statusText: "Not Found",
    url: "/api/v1/restaurants/profile",
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("findPublicRestaurantProfile", () => {
  it("devuelve null solo cuando el restaurante no existe (404)", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue(notFoundError());
    await expect(findPublicRestaurantProfile("no-existe")).resolves.toBeNull();
  });

  it("lanza el error si el backend no responde, para que error.tsx ofrezca reintentar", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue(timeoutError());
    await expect(findPublicRestaurantProfile("dormido-1")).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});

describe("getPublicRestaurantProfileOrNull", () => {
  it("no vuelve a esperar al backend si acaba de fallar para ese restaurante", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const get = vi.spyOn(apiClient, "get").mockRejectedValue(timeoutError());

    await expect(findPublicRestaurantProfile("dormido-2")).rejects.toThrow();
    expect(get).toHaveBeenCalledTimes(1);

    await expect(getPublicRestaurantProfileOrNull("dormido-2")).resolves.toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("sí consulta al backend para restaurantes sin fallos recientes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const get = vi.spyOn(apiClient, "get").mockRejectedValue(timeoutError());
    await expect(getPublicRestaurantProfileOrNull("otro")).resolves.toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });
});
