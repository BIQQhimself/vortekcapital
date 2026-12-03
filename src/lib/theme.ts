export type Theme = "dark" | "light";

const KEY = "vortek-theme";

export function getStoredTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  return window.localStorage.getItem(KEY) === "light" ? "light" : "dark";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? "#F4F7FC" : "#080D18");
  window.localStorage.setItem(KEY, theme);
}

export function initTheme() {
  applyTheme(getStoredTheme());
}
