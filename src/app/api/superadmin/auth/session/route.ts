import { NextResponse } from "next/server";
import {
  ADMIN_TOKEN_MAX_AGE_SECONDS,
  SUPERADMIN_TOKEN_COOKIE,
} from "@/lib/auth-cookie";
import {
  cookieMaxAgeSecondsForToken,
  isTokenExpired,
} from "@/lib/jwt-payload";
import { isSameOriginRequest, looksLikeJwt } from "@/lib/same-origin";
import { getSuperAdminAccessToken } from "@/lib/superadmin-auth-server";
import { fetchUpstream } from "@/lib/upstream-fetch";

type SessionBody = {
  token?: unknown;
};

/** Establece cookie HttpOnly del SuperAdmin. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origen no permitido." }, { status: 403 });
  }

  let body: SessionBody;
  try {
    body = (await request.json()) as SessionBody;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token || !looksLikeJwt(token) || isTokenExpired(token)) {
    return NextResponse.json(
      { error: "Se requiere un token válido." },
      { status: 400 },
    );
  }

  const maxAge = cookieMaxAgeSecondsForToken(
    token,
    ADMIN_TOKEN_MAX_AGE_SECONDS,
  );
  if (maxAge <= 0) {
    return NextResponse.json(
      { error: "Se requiere un token válido." },
      { status: 400 },
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SUPERADMIN_TOKEN_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
  return response;
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origen no permitido." }, { status: 403 });
  }

  const token = await getSuperAdminAccessToken();
  if (token) {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
    if (apiUrl) {
      // Timeout corto y sin lanzar: la cookie se limpia aunque el backend no responda.
      await fetchUpstream(
        `${apiUrl}/api/v1/auth/logout`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          cache: "no-store",
        },
        { timeoutMs: 5_000 },
      );
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: SUPERADMIN_TOKEN_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
