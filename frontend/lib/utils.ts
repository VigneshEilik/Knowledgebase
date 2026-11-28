export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const compactFmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const fullFmt = new Intl.NumberFormat("en");

/** 1234 -> "1.2K", 3400000 -> "3.4M" */
export function compact(n: number) {
  return compactFmt.format(n);
}

export function fullNumber(n: number) {
  return fullFmt.format(n);
}

export function timeAgo(iso: string) {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function initials(text: string) {
  const name = text.split("@")[0].replace(/[^a-zA-Z0-9 ._-]/g, "");
  const parts = name.split(/[ ._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

/** Normalise model citation styles (【1】, [1†L3]) to [1]. */
export function normalizeCitations(text: string) {
  return text.replace(/【(\d+)[^】]*】/g, "[$1]").replace(/\[(\d+)†[^\]]*\]/g, "[$1]");
}

export function safeStorage() {
  return {
    get(key: string) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key: string, value: string) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* storage unavailable */
      }
    },
  };
}
