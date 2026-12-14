import { logout, requireUser, showStatus } from "./api.js";

const status = document.querySelector("#status");
document.querySelector("#logout").addEventListener("click", () => logout());

try {
  const user = await requireUser();
  if (user) {
    document.querySelector("#who").textContent = `${user.username} (${user.role})`;
    // TODO: load GET /equipment and render cards; show the empty state when the list is empty.
    showStatus(status, "No equipment yet.", "info");
  }
} catch (error) {
  showStatus(status, error.message, "error");
}
