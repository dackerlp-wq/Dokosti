"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useEffect, useRef } from "react";
import { ANALYTICS_READY, trackAnalytics, type AnalyticsItem } from "@/lib/analytics";
import { subscribeToCookiePreference } from "@/lib/cookie-preferences";

export function useAnalyticsEvent(event: string, key: string | null, parameters: Record<string, unknown>) {
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (key === null) return;
    function send() {
      if (last.current !== key && trackAnalytics(event, parameters)) last.current = key;
    }
    const unsubscribe = subscribeToCookiePreference(send);
    window.addEventListener(ANALYTICS_READY, send);
    send();
    return () => {
      unsubscribe();
      window.removeEventListener(ANALYTICS_READY, send);
    };
  }, [event, key, parameters]);
}

export function AnalyticsEvent({ event, eventKey, parameters }: {
  event: string;
  eventKey: string | null;
  parameters: Record<string, unknown>;
}) {
  useAnalyticsEvent(event, eventKey, parameters);
  return null;
}


export function AnalyticsProductLink({ item, listId, ...props }: Omit<ComponentProps<typeof Link>, "onClick"> & { item: AnalyticsItem; listId: string }) {
  return <Link {...props} onClick={() => trackAnalytics("select_item", { item_list_id: listId, items: [item] })} />;
}
