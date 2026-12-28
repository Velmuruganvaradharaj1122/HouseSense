const THEME_KEY = "housesense_theme_v1";

export function getTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Ignore storage errors
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", normalized);
  try {
    localStorage.setItem(THEME_KEY, normalized);
  } catch {
    // Ignore storage errors
  }
  return normalized;
}

export function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  return applyTheme(current === "dark" ? "light" : "dark");
}
