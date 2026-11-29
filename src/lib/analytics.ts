import { productName, type Product } from "@/lib/catalog";
import { allowsAnalytics, readCookiePreference } from "@/lib/cookie-preferences";

export const ANALYTICS_READY = "dokosti:analytics-ready";
const measurementId = process.env.NEXT_PUBLIC_GA_ID;

type AnalyticsWindow = Window & { gtag?: (...args: unknown[]) => void };

export function analyticsPageAllowed(path: string, query: string) {
  if (/^\/(admin|auth|ucet|predplatne|k)(\/|$)/.test(path)) return false;
  return path !== "/registrace" || !new URLSearchParams(query).has("kiosk");
}

const CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_content", "utm_term"];

export function analyticsPageLocation(path: string) {
  const clean = new URL(window.location.origin + path);
  const current = new URLSearchParams(window.location.search);
  for (const key of CAMPAIGN_KEYS) {
    const value = current.get(key);
    if (value && /^[a-z0-9_-]{1,80}$/i.test(value)) clean.searchParams.set(key, value);
  }
  return clean.href;
}

export function trackAnalytics(event: string, parameters: Record<string, unknown> = {}) {
  if (!measurementId || !allowsAnalytics(readCookiePreference())) return false;
  if (!analyticsPageAllowed(window.location.pathname, window.location.search)) return false;
  const target = window as AnalyticsWindow;
  if (!target.gtag || Reflect.get(target, `ga-disable-${measurementId}`) === true) return false;
  try {
    target.gtag("event", event, {
      ...parameters,
      send_to: measurementId,
      page_location: analyticsPageLocation(target.location.pathname),
      page_referrer: document.referrer ? new URL(document.referrer).origin : "",
    });
    return true;
  } catch {
    return false;
  }
}

export type AnalyticsItem = {
  item_id?: string;
  item_name: string;
  item_category?: string;
  item_brand?: string;
  price: number;
  quantity: number;
  discount?: number;
};

export function analyticsItem(product: Product, quantity = 1): AnalyticsItem {
  return {
    item_id: product.slug,
    item_name: productName(product),
    item_category: product.line,
    item_brand: product.producer || undefined,
    price: product.priceCzk,
    quantity,
  };
}

export function ecommercePayload(items: AnalyticsItem[]) {
  const value = Math.round(items.reduce((total, item) => total + item.price * item.quantity, 0) * 100) / 100;
  return { currency: "CZK", value, items: items.slice(0, 200) };
}

export type AnalyticsOrder = {
  transaction_id: string;
  value: number;
  shipping: number;
  items: { name: string; qty: number; unit_price_czk: number }[];
};

export function purchasePayload(order: AnalyticsOrder, cartItems: AnalyticsItem[]) {
  const gross = order.items.reduce((sum, item) => sum + Math.round(item.unit_price_czk * item.qty), 0);
  const paidRatio = gross > 0 ? Math.min(1, Math.max(0, order.value / gross)) : 1;

  return {
    transaction_id: order.transaction_id,
    value: order.value,
    shipping: order.shipping,
    currency: "CZK",
    items: order.items.slice(0, 200).map(({ name, qty, unit_price_czk }) => {
      const candidates = cartItems.filter((item) => item.item_name === name && item.quantity === qty);
      const catalogItem = candidates.length === 1 ? candidates[0] : undefined;
      const price = Math.round(unit_price_czk * paidRatio * 100) / 100;
      return {
        item_id: catalogItem?.item_id,
        item_name: name,
        item_category: catalogItem?.item_category,
        item_brand: catalogItem?.item_brand,
        price,
        quantity: qty,
        discount: Math.round((unit_price_czk - price) * 100) / 100,
      };
    }),
  };
}
