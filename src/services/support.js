function idempotencyKey() {
  return crypto.randomUUID();
}

async function supportFetch(path, { method = "GET", token, body, idempotent = false } = {}) {
  const headers = { accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idempotent) headers["Idempotency-Key"] = idempotencyKey();

  let response;
  try {
    response = await fetch(`/api/support/${path}`, {
      method,
      headers,
      credentials: "same-origin",
      cache: "no-store",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not connect to support. Check your connection and try again.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const error = new Error(payload?.message || `Support request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export function listSupportRequests(token, { page = 1, limit = 20 } = {}) {
  return supportFetch(`requests?page=${page}&limit=${limit}`, { token });
}

export function getSupportRequest(token, ticketId) {
  return supportFetch(`requests/${encodeURIComponent(ticketId)}`, { token });
}

export function getSupportRequestByNumber(token, ticketNumber) {
  return supportFetch(`requests/by-number/${encodeURIComponent(ticketNumber)}`, { token });
}

export function createSupportRequest(token, request) {
  return supportFetch(token ? "requests" : "guest/requests", {
    method: "POST",
    token,
    body: request,
    idempotent: true,
  });
}

export function getGuestSupportRequest(ticketNumber) {
  return supportFetch(`guest/requests/${encodeURIComponent(ticketNumber)}`);
}

export function replyToSupportRequest(token, ticketId, message) {
  return supportFetch(`requests/${encodeURIComponent(ticketId)}/messages`, {
    method: "POST",
    token,
    body: { message },
    idempotent: true,
  });
}

export function replyToGuestSupportRequest(ticketNumber, message) {
  return supportFetch(`guest/requests/${encodeURIComponent(ticketNumber)}/messages`, {
    method: "POST",
    body: { message },
    idempotent: true,
  });
}

export function requestGuestSupportAccess(ticketNumber, email) {
  return supportFetch("guest/access-link", {
    method: "POST",
    body: { ticketNumber, email },
  });
}

export function exchangeGuestSupportLink(token) {
  return supportFetch("guest/access/exchange", {
    method: "POST",
    body: { token },
  });
}

export function revokeGuestSupportAccess(ticketNumber) {
  return supportFetch(`guest/requests/${encodeURIComponent(ticketNumber)}/access`, {
    method: "DELETE",
  });
}
