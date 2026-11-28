"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const KEY = "dokosti-consent";
const listeners = new Set<() => void>();
let sessionPreference: string | null = null;

function read() {
  if (sessionPreference !== null) return sessionPreference;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    sessionPreference = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function clearMarketingCookies() {
  for (const entry of document.cookie.split(";")) {
    const name = entry.split("=")[0].trim();
    if (!name.startsWith("dokosti_eco.")) continue;
    document.cookie = `${name}=; Max-Age=0; Path=/`;
    document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${location.hostname}`;
    if (location.hostname.endsWith(".dokosti.cz")) {
      document.cookie = `${name}=; Max-Age=0; Path=/; Domain=dokosti.cz`;
    }
  }
}

type Tracker = ((...args: unknown[]) => void) & { q?: unknown[][] };
const trackedWindow = () => window as Window & { ecotrack?: Tracker; GlobalSnowplowNamespace?: string[] };
let lastTrackedPath: string | null = null;

function EcomailTracking({ appId, path }: { appId: string; path: string }) {
  useEffect(() => {
    const target = trackedWindow();
    if (!target.ecotrack) {
      target.GlobalSnowplowNamespace = ["ecotrack", ...(target.GlobalSnowplowNamespace ?? [])];
      const queue: unknown[][] = [];
      target.ecotrack = Object.assign((...args: unknown[]) => { queue.push(args); }, { q: queue });
      target.ecotrack("newTracker", "cf", "d2dpiwfhf3tz0r.cloudfront.net", {
        appId, respectDoNotTrack: true, cookieName: "dokosti_eco", discoverRootDomain: false,
      });
    }
    if (lastTrackedPath !== path) {
      lastTrackedPath = path;
      target.ecotrack("setUserIdFromLocation", "ecmid");
      target.ecotrack("setCustomUrl", window.location.origin + path);
      target.ecotrack("setReferrerUrl", document.referrer ? new URL(document.referrer).origin : "");
      target.ecotrack("trackPageView");
    }
  }, [appId, path]);
  return <Script src="https://d70shl7vidtft.cloudfront.net/ecmtr-2.4.2.js" strategy="lazyOnload" />;
}

export function CookieConsent({ ecomailAppId }: { ecomailAppId?: string }) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  const pathname = usePathname();
  const publicPage = !/^\/(ucet|predplatne|k|pokladna|registrace)(\/|$)/.test(pathname);
  const preference = useSyncExternalStore(subscribe, read, () => null);
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const analytics = preference === "granted" || preference === "analytics" || preference === "all";
  const marketing = preference === "marketing" || preference === "all";
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [analyticsChoice, setAnalyticsChoice] = useState<boolean | null>(null);
  const [marketingChoice, setMarketingChoice] = useState<boolean | null>(null);

  useEffect(() => {
    if (marketing || !trackedWindow().ecotrack) return;
    clearMarketingCookies();
    window.location.reload();
  }, [marketing]);

  if ((!gaId && !ecomailAppId) || !mounted || /^\/(admin|auth)(\/|$)/.test(pathname)) return null;

  function save(allowAnalytics: boolean, allowMarketing: boolean) {
    const choice = allowAnalytics ? (allowMarketing ? "all" : "analytics") : (allowMarketing ? "marketing" : "denied");
    sessionPreference = choice;
    try {
      window.localStorage.setItem(KEY, choice);
    } catch {
      // The preference remains active in this page if storage is unavailable.
    }
    if (marketing && !allowMarketing) clearMarketingCookies();
    if (analytics && !allowAnalytics) {
      if (gaId) Object.assign(window, { [`ga-disable-${gaId}`]: true });
      window.location.reload();
    }
    listeners.forEach((listener) => listener());
    setSettingsOpen(false);
    setAnalyticsChoice(null);
    setMarketingChoice(null);
  }

  const showBanner = preference === null || settingsOpen;
  return (
    <>
      {gaId && analytics && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
          <Script id="ga" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(gaId)},{anonymize_ip:true});`}
          </Script>
        </>
      )}
      {ecomailAppId && marketing && publicPage && <EcomailTracking appId={ecomailAppId} path={pathname} />}
      {showBanner ? (
        <div role="dialog" aria-label="Nastavení cookies" className="fixed inset-x-3 bottom-3 z-30 mx-auto max-w-lg rounded-card border border-line bg-white p-4 text-sm">
          <p>Nutné cookies pomáhají webu fungovat. O využití volitelných cookies rozhodujete vy.</p>
          {gaId && (
            <label className="mt-2 flex items-center gap-2">
              <input type="checkbox" checked={analyticsChoice ?? analytics} onChange={(event) => setAnalyticsChoice(event.target.checked)} />
              Analytické cookies (Google Analytics)
            </label>
          )}
          {ecomailAppId && (
            <label className="mt-2 flex items-center gap-2">
              <input type="checkbox" checked={marketingChoice ?? marketing} onChange={(event) => setMarketingChoice(event.target.checked)} />
              Marketingové cookies (Ecomail) pro měření návštěv z newsletteru
            </label>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => save(false, false)}>Jen nutné</Button>
            <Button type="button" variant="secondary" onClick={() => save(Boolean(gaId && (analyticsChoice ?? analytics)), Boolean(ecomailAppId && (marketingChoice ?? marketing)))}>Uložit výběr</Button>
            <Button type="button" onClick={() => save(Boolean(gaId), Boolean(ecomailAppId))}>Povolit všechny</Button>
          </div>
        </div>
      ) : (
        <button type="button" className="fixed bottom-2 left-2 z-20 rounded-control border border-line bg-white px-2 py-1 text-small" onClick={() => setSettingsOpen(true)}>
          Nastavení cookies
        </button>
      )}
    </>
  );
}
