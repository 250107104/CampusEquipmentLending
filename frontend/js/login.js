import { API_URL } from "./config.js";
import { buildApiError, setToken, showStatus } from "./api.js";

const form = document.querySelector("#login-form");
const status = document.querySelector("#status");
const button = form.querySelector("button[type=submit]");

if (new URLSearchParams(location.search).get("reason") === "expired") {
  showStatus(status, "Your session ended. Please log in again.", "info");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  button.disabled = true;
  showStatus(status, "Logging in…", "info");

  try {
    // OAuth2PasswordRequestForm expects form data; the "username" field carries the email.
    const body = new URLSearchParams({ username: form.email.value.trim(), password: form.password.value });
    let response;
    try {
      response = await fetch(`${API_URL}/auth/token`, { method: "POST", body });
    } catch {
      throw new Error("Cannot reach the server. Check your connection and try again.");
    }
    if (!response.ok) throw await buildApiError(response);
    setToken((await response.json()).access_token);
    location.href = "index.html";
  } catch (error) {
    showStatus(status, error.message, "error");
  } finally {
    button.disabled = false;
  }
});
