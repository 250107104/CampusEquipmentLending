import { API_URL } from "./config.js";

// shortcut: token in localStorage survives page navigation but is readable by any XSS;
// always render user text with textContent. An HttpOnly cookie would be the production upgrade.
const TOKEN_KEY = "accessToken";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);

export function logout(reason) {
  localStorage.removeItem(TOKEN_KEY);
  const query = reason ? `?reason=${encodeURIComponent(reason)}` : "";
  location.href = `login.html${query}`;
}

/** fetch wrapper: adds JSON + Bearer headers and handles an expired session in one place. */
export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof URLSearchParams)) headers.set("Content-Type", "application/json");
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  if (response.status === 401 && token) logout("expired");
  return response;
}

/** Turns a failed response into a readable Error (FastAPI 422 details included, no stack traces). */
export async function buildApiError(response) {
  let data = null;
  try { data = await response.json(); } catch {}

  if (response.status === 422 && Array.isArray(data?.detail)) {
    return new Error(data.detail.map((e) => `${e.loc?.at(-1) ?? "field"}: ${e.msg}`).join(". "));
  }
  if (typeof data?.detail === "string") return new Error(data.detail);
  return new Error(`Request failed (${response.status}). Please try again.`);
}

/** Show a message in a .status element. kind: "error" | "success" | "info" | "" to clear. */
export function showStatus(element, message = "", kind = "") {
  element.textContent = message;
  element.className = `status ${kind}`.trim();
}

/** Redirect to login when there is no token; returns the current user otherwise. */
export async function requireUser() {
  if (!getToken()) {
    location.href = "login.html";
    return null;
  }
  const response = await apiFetch("/users/me");
  if (!response.ok) throw await buildApiError(response);
  return response.json();
}
