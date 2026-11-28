import { safeStorage } from "./utils";

export type ThemePref = "light" | "dark" | "system";

export function getThemePref(): ThemePref {
  const v = safeStorage().get("theme");
  return v === "light" || v === "dark" ? v : "system";
}

export function applyTheme(pref: ThemePref) {
  safeStorage().set("theme", pref);
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

/** Inlined in <head> so the right theme is applied before first paint (no flash). */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;
