import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const GUEST_COOKIE_PREFIX = "spoken_support_";
const ticketNumberPattern = /^SO-\d{8}-[A-F0-9]{16}$/;

function backendBaseUrl() {
  const configured = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  if (configured) return configured.replace(/\/$/, "");
  return process.env.NODE_ENV === "production" ? null : "http://localhost:5001";
}

function jsonError(message, status) {
  return NextResponse.json({ success: false, message }, { status });
}

function guestCookieName(ticketNumber) {
  return `${GUEST_COOKIE_PREFIX}${ticketNumber}`;
}

function isSameOriginMutation(request) {
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(request.method)) return true;
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

async function proxy(request, context) {
  const { path = [] } = await context.params;
  if (!path.length || path.some((part) => !/^[A-Za-z0-9._:-]+$/.test(part))) {
    return jsonError("Invalid support API path.", 400);
  }

  const upstreamBase = backendBaseUrl();
  if (!upstreamBase) return jsonError("Support is not configured on this server.", 503);

  const isGuestRoute = path[0] === "guest";
  const isGuestSessionRoute = isGuestRoute && path[1] === "requests" && ticketNumberPattern.test(path[2] || "");
  if (isGuestSessionRoute && !isSameOriginMutation(request)) {
    return jsonError("This support action must come from the Spoken Odyssey website.", 403);
  }

  const headers = new Headers({ accept: "application/json" });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const cookieStore = await cookies();
  const ticketNumber = isGuestSessionRoute ? path[2] : null;
  const guestCookie = ticketNumber ? cookieStore.get(guestCookieName(ticketNumber))?.value : null;

  if (guestCookie) {
    headers.set("authorization", `Bearer ${guestCookie}`);
  } else if (!isGuestRoute) {
    const authorization = request.headers.get("authorization");
    if (authorization) headers.set("authorization", authorization);
  }

  const idempotencyKey = request.headers.get("idempotency-key");
  if (idempotencyKey) headers.set("idempotency-key", idempotencyKey);

  const upstreamUrl = new URL(`/api/support/${path.map(encodeURIComponent).join("/")}`, upstreamBase);
  upstreamUrl.search = new URL(request.url).search;

  let body;
  if (!["GET", "HEAD"].includes(request.method)) body = await request.text();
  if (body && body.length > 20_000) return jsonError("The support request is too large.", 413);

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: body || undefined,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return jsonError("Could not connect to the support service. Please try again shortly.", 502);
  }

  const responseText = await upstream.text();
  let payload;
  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch {
    return jsonError("The support service returned an unexpected response.", 502);
  }

  const isExchange = path.join("/") === "guest/access/exchange";
  if (isExchange && upstream.ok) {
    const exchanged = payload?.data || {};
    if (!ticketNumberPattern.test(exchanged.ticketNumber || "")) {
      return jsonError("The support service returned an invalid access session.", 502);
    }

    // Registered-user tickets must continue through the account inbox. This
    // response deliberately has no guest session token and should pass through
    // without setting a guest cookie.
    if (exchanged.requiresLogin === true) {
      return NextResponse.json({
        ...payload,
        data: { ticketNumber: exchanged.ticketNumber, requiresLogin: true },
      }, { status: upstream.status });
    }

    if (!exchanged.accessToken) {
      return jsonError("The support service returned an invalid access session.", 502);
    }

    const expiresAt = new Date(exchanged.expiresAt);
    const maxAge = Number.isFinite(expiresAt.getTime())
      ? Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
      : 14 * 24 * 60 * 60;
    const response = NextResponse.json({
      ...payload,
      data: { ticketNumber: exchanged.ticketNumber, expiresAt: exchanged.expiresAt },
    }, { status: upstream.status });

    response.cookies.set(guestCookieName(exchanged.ticketNumber), exchanged.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: `/api/support/guest/requests/${exchanged.ticketNumber}`,
      maxAge,
    });
    return response;
  }

  if (request.method === "DELETE" && isGuestSessionRoute && upstream.ok) {
    const response = NextResponse.json(payload, { status: upstream.status });
    response.cookies.set(guestCookieName(ticketNumber), "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: `/api/support/guest/requests/${ticketNumber}`,
      maxAge: 0,
    });
    return response;
  }

  return NextResponse.json(payload, { status: upstream.status });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
