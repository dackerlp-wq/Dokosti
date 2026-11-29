const KEY = "dokosti-consent";
const listeners = new Set<() => void>();
type Preference = "denied" | "analytics" | "marketing" | "all";
let memoryPreference: Preference | null = null;

function parse(value: string | null): Preference | null {
  if (value === "granted") return "analytics";
  return value === "denied" || value === "analytics" || value === "marketing" || value === "all" ? value : null;
}

export function readCookiePreference(): Preference | null {
  if (memoryPreference !== null) return memoryPreference;
  let fallback: Preference | null = null;
  try {
    fallback = parse(window.sessionStorage.getItem(KEY));
  } catch {
    // Session storage can be blocked independently of local storage.
  }
  if (fallback) return fallback;
  try {
    return parse(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function allowsAnalytics(preference: Preference | null) {
  return preference === "analytics" || preference === "all";
}

export function allowsMarketing(preference: Preference | null) {
  return preference === "marketing" || preference === "all";
}

export function subscribeToCookiePreference(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    memoryPreference = null;
    clearFallback();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function clearFallback() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // The browser may block session storage.
  }
}

export function saveCookiePreference(analytics: boolean, marketing: boolean) {
  const preference = analytics ? (marketing ? "all" : "analytics") : (marketing ? "marketing" : "denied");
  memoryPreference = preference;
  try {
    window.localStorage.setItem(KEY, preference);
    clearFallback();
  } catch {
    try {
      window.sessionStorage.setItem(KEY, preference);
    } catch {
      // Keep the choice in memory if the browser blocks both storage mechanisms.
    }
  }
  listeners.forEach((listener) => listener());
}
