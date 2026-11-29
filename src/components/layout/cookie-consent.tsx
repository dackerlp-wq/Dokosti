"use client";

import { Cookie, LockKeyhole, X } from "lucide-react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ANALYTICS_READY, analyticsPageAllowed, analyticsPageLocation, trackAnalytics } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import {
  allowsAnalytics, allowsMarketing, readCookiePreference, saveCookiePreference, subscribeToCookiePreference,
} from "@/lib/cookie-preferences";

const OPEN_SETTINGS = "dokosti:cookie-settings";
const HEADING_ID = "cookie-consent-heading";
const PANEL_ID = "cookie-consent-panel";
const gaId = process.env.NEXT_PUBLIC_GA_ID;
const actionClass = "min-h-11 w-full px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green";
const getServerPreference = () => null;
const getMounted = () => true;
const getServerMounted = () => false;
const subscribeMounted = () => () => {};

type Tracker = ((...args: unknown[]) => void) & { q?: unknown[][] };
type TrackingWindow = Window & {
  dataLayer?: unknown[];
  ecotrack?: Tracker;
  GlobalSnowplowNamespace?: string[];
  gtag?: (...args: unknown[]) => void;
};

const trackingWindow = () => window as TrackingWindow;
let lastTrackedPath: string | null = null;
let analyticsStarted = false;
let lastAnalyticsPath: string | null = null;

function clearTrackingCookies(analytics: boolean, marketing: boolean) {
  const domains = [location.hostname];
  if (location.hostname.endsWith(".dokosti.cz")) domains.push("dokosti.cz");
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    const isAnalytics = name === "_ga" || name.startsWith("_ga_") || name === "_gid" || name === "_gat" || name.startsWith("_gat_");
    const isMarketing = name.startsWith("dokosti_eco.");
    if ((analytics && isAnalytics) || (marketing && isMarketing)) {
      document.cookie = `${name}=; Max-Age=0; Path=/`;
      domains.forEach((domain) => {
        document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${domain}`;
      });
    }
  }
}

function setAnalyticsDisabled(disabled: boolean) {
  if (gaId) Object.assign(window, { [`ga-disable-${gaId}`]: disabled });
}

function GoogleAnalytics({ id, path }: { id: string; path: string }) {
  useEffect(() => {
    const target = trackingWindow();
    setAnalyticsDisabled(false);
    const pageLocation = analyticsPageLocation(path);
    const pageReferrer = document.referrer ? new URL(document.referrer).origin : "";
    target.dataLayer ??= [];
    target.gtag ??= function () {
      // Google tag expects arguments objects in its bootstrap queue.
      // eslint-disable-next-line prefer-rest-params
      target.dataLayer?.push(arguments);
    };
    if (!analyticsStarted) {
      analyticsStarted = true;
      target.gtag("consent", "default", {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      target.gtag("js", new Date());
      target.gtag("config", id, {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: pageLocation,
        page_referrer: pageReferrer,
      });
      lastAnalyticsPath = path;
    } else {
      target.gtag("config", id, { update: true, send_page_view: false, page_location: pageLocation, page_referrer: pageReferrer });
    }
    if (lastAnalyticsPath !== path && trackAnalytics("page_view")) lastAnalyticsPath = path;
    window.dispatchEvent(new Event(ANALYTICS_READY));
  }, [id, path]);
  return <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} strategy="lazyOnload" />;
}

function EcomailTracking({ appId, path }: { appId: string; path: string }) {
  useEffect(() => {
    const target = trackingWindow();
    if (!target.ecotrack) {
      target.GlobalSnowplowNamespace = ["ecotrack", ...(target.GlobalSnowplowNamespace ?? [])];
      const queue: unknown[][] = [];
      target.ecotrack = Object.assign((...args: unknown[]) => { queue.push(args); }, { q: queue });
      target.ecotrack("newTracker", "cf", "d2dpiwfhf3tz0r.cloudfront.net", {
        appId, respectDoNotTrack: true, cookieName: "dokosti_eco", discoverRootDomain: false,
      });
    }
    if (lastTrackedPath === path) return;
    lastTrackedPath = path;
    target.ecotrack("setUserIdFromLocation", "ecmid");
    target.ecotrack("setCustomUrl", window.location.origin + path);
    target.ecotrack("setReferrerUrl", document.referrer ? new URL(document.referrer).origin : "");
    target.ecotrack("trackPageView");
  }, [appId, path]);
  return <Script src="https://d70shl7vidtft.cloudfront.net/ecmtr-2.4.2.js" strategy="lazyOnload" />;
}

export function CookieSettingsButton() {
  return (
    <button
      type="button"
      aria-controls={PANEL_ID}
      aria-haspopup="dialog"
      className="rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
      onClick={() => window.dispatchEvent(new Event(OPEN_SETTINGS))}
    >
      Nastavení cookies
    </button>
  );
}

function Category({ name, children, checked, onChange }: {
  name: string;
  children: ReactNode;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const Element = onChange ? "label" : "div";
  return (
    <Element className="flex items-center justify-between gap-4 rounded-card border border-line bg-white px-4 py-3 has-[input]:cursor-pointer">
      <span>
        <span className="block font-extrabold text-green">{name}</span>
        <span className="mt-0.5 block text-sm leading-snug text-muted">{children}</span>
      </span>
      {onChange ? (
        <span className="relative flex shrink-0 items-center">
          <input
            type="checkbox"
            role="switch"
            aria-label={name}
            className="peer sr-only"
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
          />
          <span aria-hidden className="h-6 w-11 rounded-full border border-muted bg-line transition-colors peer-checked:border-green peer-checked:bg-green peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-green" />
          <span aria-hidden className="pointer-events-none absolute left-1 size-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5" />
        </span>
      ) : (
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-sage px-3 py-1 text-xs font-extrabold text-green">
          <LockKeyhole className="size-3" aria-hidden /> Vždy aktivní
        </span>
      )}
    </Element>
  );
}

export function CookieConsent({ ecomailAppId }: { ecomailAppId?: string }) {
  const pathname = usePathname();
  const hidden = /^\/(admin|auth)(\/|$)/.test(pathname);
  const publicPage = !hidden && !/^\/(ucet|predplatne|k|pokladna|registrace)(\/|$)/.test(pathname);
  const preference = useSyncExternalStore(subscribeToCookiePreference, readCookiePreference, getServerPreference);
  const mounted = useSyncExternalStore(subscribeMounted, getMounted, getServerMounted);
  const analytics = allowsAnalytics(preference);
  const analyticsPage = mounted && analyticsPageAllowed(pathname, window.location.search);
  const marketing = allowsMarketing(preference);
  const [choices, setChoices] = useState<{ analytics: boolean; marketing: boolean } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const summarySettings = useRef<HTMLButtonElement>(null);
  const settingsOpen = choices !== null;

  useEffect(() => {
    const open = () => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setChoices({ analytics, marketing });
    };
    window.addEventListener(OPEN_SETTINGS, open);
    return () => window.removeEventListener(OPEN_SETTINGS, open);
  }, [analytics, marketing]);

  useEffect(() => {
    if (settingsOpen) heading.current?.focus({ preventScroll: true });
  }, [settingsOpen]);

  useEffect(() => {
    if (!mounted) return;
    setAnalyticsDisabled(!analytics || !analyticsPage);
    if (!analyticsPage) lastAnalyticsPath = null;
    if (!publicPage) lastTrackedPath = null;
    clearTrackingCookies(Boolean(gaId && !analytics), Boolean(ecomailAppId && !marketing));
    if ((!marketing && trackingWindow().ecotrack) || (!analytics && analyticsStarted)) {
      window.location.reload();
    }
  }, [analytics, analyticsPage, ecomailAppId, marketing, mounted, publicPage]);

  if (!mounted || hidden) return null;

  function close() {
    setChoices(null);
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    else requestAnimationFrame(() => summarySettings.current?.focus({ preventScroll: true }));
  }

  function save(allowAnalytics: boolean, allowMarketing: boolean) {
    const analyticsActive = Boolean(gaId && allowAnalytics);
    const marketingActive = Boolean(ecomailAppId && allowMarketing);
    if (!analyticsActive) setAnalyticsDisabled(true);
    saveCookiePreference(analyticsActive, marketingActive);
    close();
  }

  const showBanner = settingsOpen || (preference === null && Boolean(gaId || ecomailAppId));
  return (
    <>
      {gaId && analytics && analyticsPage && <GoogleAnalytics id={gaId} path={pathname} />}
      {ecomailAppId && marketing && publicPage && <EcomailTracking appId={ecomailAppId} path={pathname} />}
      {showBanner && (
        <section
          id={PANEL_ID}
          role={settingsOpen ? "dialog" : "region"}
          aria-labelledby={HEADING_ID}
          onKeyDown={(event) => {
            if (event.key === "Escape" && settingsOpen) {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
          }}
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[70] mx-auto max-h-[calc(100dvh-1.5rem)] max-w-2xl overflow-y-auto rounded-panel border border-line bg-paper text-ink shadow-[0_8px_36px_#16261e38] sm:inset-x-6 sm:bottom-6"
        >
          <div className="flex items-start gap-3 rounded-t-panel bg-cream px-4 pt-4 pb-3 sm:gap-4 sm:px-6 sm:pt-5">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-green text-cream sm:size-12">
              <Cookie className="size-5 sm:size-6" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <h2 ref={heading} tabIndex={-1} id={HEADING_ID} className="text-xl leading-tight sm:text-2xl">
                {settingsOpen ? "Nastavení cookies" : "Cookies na DoKosti"}
              </h2>
              <p className="mt-1 text-sm leading-snug text-muted">
                {settingsOpen
                  ? "Vyberte, co nám dovolíte měřit. Volbu můžete kdykoli změnit v patičce."
                  : "Nutné cookies udržují web v chodu. O volitelných cookies rozhodujete vy."}
              </p>
            </div>
            {settingsOpen && (
              <button type="button" aria-label="Zavřít nastavení cookies" onClick={close}
                className="grid size-11 shrink-0 place-items-center rounded-full text-green hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2">
                <X className="size-5" aria-hidden />
              </button>
            )}
          </div>
          {choices && (
            <div className="grid gap-2 px-4 pt-3 sm:px-6">
              <Category name="Nutné">Přihlášení, košík a uložení vaší volby.</Category>
              {gaId && (
                <Category name="Analytické" checked={choices.analytics} onChange={(value) => setChoices({ ...choices, analytics: value })}>
                  Google Analytics měří návštěvnost a používání webu.
                </Category>
              )}
              {ecomailAppId && (
                <Category name="Marketingové" checked={choices.marketing} onChange={(value) => setChoices({ ...choices, marketing: value })}>
                  Ecomail měří návštěvy z newsletteru. Odběr e-mailů má vlastní souhlas.
                </Category>
              )}
            </div>
          )}
          <div className="grid gap-2 px-4 py-4 min-[420px]:grid-cols-3 sm:px-6">
            <Button variant="secondary" className={actionClass} onClick={() => save(false, false)}>Jen nutné</Button>
            {choices ? (
              <Button variant="secondary" className={actionClass} onClick={() => save(choices.analytics, choices.marketing)}>Uložit výběr</Button>
            ) : (
              <Button ref={summarySettings} variant="secondary" className={actionClass} onClick={(event) => {
                opener.current = event.currentTarget;
                setChoices({ analytics, marketing });
              }}>Nastavení</Button>
            )}
            {(gaId || ecomailAppId) && (
              <Button variant="secondary" className={actionClass} onClick={() => save(true, true)}>Povolit všechny</Button>
            )}
          </div>
        </section>
      )}
    </>
  );
}
