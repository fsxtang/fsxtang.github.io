// Follows the visitor's device until they press the switch, then remembers their choice.
const root = document.documentElement;
const device = matchMedia("(prefers-color-scheme: dark)");
const button = document.querySelector(".toggle");

const current = () => root.dataset.theme || (device.matches ? "dark" : "light");

function label() {
  const other = current() === "dark" ? "Light" : "Dark";
  button.textContent = other;
  button.setAttribute("aria-label", `Switch to ${other.toLowerCase()} mode`);
}

button.hidden = false;
button.addEventListener("click", () => {
  root.dataset.theme = current() === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch {}
  label();
});
device.addEventListener("change", label);
label();
