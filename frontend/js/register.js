import { apiFetch, buildApiError, showStatus } from "./api.js";

const form = document.querySelector("#register-form");
const status = document.querySelector("#status");
const button = form.querySelector("button[type=submit]");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  button.disabled = true;
  showStatus(status, "Creating account…", "info");

  try {
    const response = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: form.email.value.trim(),
        username: form.username.value.trim(),
        password: form.password.value,
      }),
    });
    if (!response.ok) throw await buildApiError(response);
    showStatus(status, "Account created. Redirecting to log in…", "success");
    setTimeout(() => (location.href = "login.html"), 1000);
  } catch (error) {
    showStatus(status, error.message, "error");
  } finally {
    button.disabled = false;
  }
});
