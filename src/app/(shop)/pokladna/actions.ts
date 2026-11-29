"use server";

import type { AnalyticsOrder } from "@/lib/analytics";

import type { PlanHandoff } from "@/lib/cart-plan";
import { productName, type Product } from "@/lib/catalog";
import { getProduct } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { nextDeliveryDays, paymentMethods, shippingMethods, shippingPrice, type PaymentId, type ShippingId } from "@/lib/shipping";
import { sendEmail } from "@/lib/email/send";
import { subscriptionCreated } from "@/lib/email/templates";
import { sendNewOrderEmails } from "@/lib/order-emails";
import { SITE_URL } from "@/lib/seo";
import { getAuthSupabase } from "@/lib/supabase/auth";
import { getSupabase } from "@/lib/supabase/server";

export type CheckoutInput = {
  lines: { slug: string; qty: number }[];
  shipping: ShippingId;
  payment: PaymentId;
  /** Rozvozový den (ISO datum), jen u rozvozu. */
  deliveryDate?: string;
  couponCode?: string;
  pointsRedeem?: number;
  /** Pravidelný odběr: interval, den v týdnu a datum první dodávky. */
  subscribe?: { intervalDays: number; weekday: number; firstDate: string; everyNth?: Record<string, number>; plan?: PlanHandoff };
  customer: {
    name: string;
    email: string;
    phone: string;
    street: string;
    city: string;
    zip: string;
    note: string;
  };
};

export type CheckoutResult =
  | { ok: true; orderNumber: string; totalCzk: number; pointsEarned: number; analyticsOrder?: AnalyticsOrder; subscription?: { token: string; nextDate: string } }
  | { ok: false; error: string };

const DB_ERRORS: [string, string][] = [
  ["out of stock", "Některé zboží už není skladem v požadovaném množství. Upravte prosím košík."],
  ["unavailable", "Některé zboží už není v nabídce. Upravte prosím košík."],
  ["below minimum", "Objednávka nedosahuje minimální částky pro tento způsob dodání."],
  ["coupon:", "Slevový kód nejde použít. Zkontrolujte ho prosím."],
  ["points", "Kostičky nejde uplatnit v tomto množství."],
  ["loyalty login required", "Přihlaste se a použijte e-mail svého účtu, abyste mohli uplatnit Kostičky."],
  ["shipping disabled", "Tento způsob dodání teď nenabízíme."],
];

/**
 * Přijme objednávku. Ceny, dopravu, slevu i Kostičky počítá databázová funkce
 * create_order z vlastních dat, web jen předává, co zákazník vybral.
 * Když Supabase není nastavené, objednávka se jen zaloguje (vývoj).
 */
export async function submitOrder(input: CheckoutInput): Promise<CheckoutResult> {
  const settings = await getSettings();
  const method = shippingMethods(settings).find((s) => s.id === input.shipping);
  const payment = paymentMethods(settings).find((p) => p.id === input.payment);
  if (!method || !payment) return { ok: false, error: "Neplatný způsob dodání nebo platby." };

  const c = input.customer;
  if (!c.name.trim() || !c.email.includes("@") || !c.phone.trim()) {
    return { ok: false, error: "Doplňte prosím jméno, e-mail a telefon." };
  }
  if (method.id !== "odber" && (!c.street.trim() || !c.city.trim() || !c.zip.trim())) {
    return { ok: false, error: "Pro doručení potřebujeme adresu." };
  }
  if (method.id === "prepravce" && payment.id === "hotove") {
    return { ok: false, error: "U přepravce nejde platit na místě." };
  }
  let deliveryDate = "";
  if (method.id === "rozvoz") {
    const options = nextDeliveryDays(settings.shipping.rozvoz.days);
    if (!input.deliveryDate || !options.includes(input.deliveryDate)) {
      return { ok: false, error: "Vyberte den rozvozu." };
    }
    deliveryDate = input.deliveryDate;
  }

  const items = input.lines
    .map((l) => ({ product_slug: l.slug, qty: Math.floor(l.qty) }))
    .filter((l) => l.qty >= 1);
  if (items.length === 0) return { ok: false, error: "Košík je prázdný." };

  let subscribe: { intervalDays: number; weekday: number; firstDate: string; everyNth: Record<string, number>; plan?: PlanHandoff } | null = null;
  if (input.subscribe && settings.subscription.enabled) {
    const { intervalDays, weekday, firstDate } = input.subscribe;
    if (![14, 28].includes(intervalDays) || !(weekday >= 0 && weekday <= 6) || !/^\d{4}-\d{2}-\d{2}$/.test(firstDate)) {
      return { ok: false, error: "Neplatné nastavení pravidelného odběru." };
    }
    const everyNth: Record<string, number> = {};
    for (const [slug, n] of Object.entries(input.subscribe.everyNth ?? {})) if (Number.isInteger(n) && n >= 1 && n <= 12) everyNth[slug] = n;
    subscribe = { intervalDays, weekday, firstDate: method.id === "rozvoz" ? deliveryDate : firstDate, everyNth, plan: cleanPlan(input.subscribe.plan) };
  }

  const order = {
    customer_name: c.name.trim(),
    customer_email: c.email.trim(),
    customer_phone: c.phone.trim(),
    street: c.street.trim(),
    city: c.city.trim(),
    zip: c.zip.trim(),
    note: c.note.trim(),
    shipping_method: method.id,
    payment_method: payment.id,
    delivery_date: deliveryDate,
    coupon_code: (input.couponCode ?? "").trim(),
    points_redeem: Math.max(0, Math.floor(input.pointsRedeem ?? 0)),
    subscribe_interval: subscribe ? String(subscribe.intervalDays) : "",
  };

  if (!getSupabase()) {
    // vývoj bez databáze: spočítat aspoň orientačně
    let subtotal = 0;
    for (const i of items) {
      const p = await getProduct(i.product_slug);
      if (p) subtotal += p.priceCzk * i.qty;
    }
    console.info("[objednávka, Supabase není nastavené]", order, items);
    return { ok: true, orderNumber: `DKDEV${Date.now().toString().slice(-4)}`, totalCzk: subtotal + shippingPrice(method, subtotal), pointsEarned: 0 };
  }

  // Zachovej objednávku hosta jako anonymní, ale předej ověřený účet, pokud je přihlášen.
  const db = await getAuthSupabase();

  const { data, error } = await db.rpc("create_order", { p_order: order, p_items: items });
  if (error || !data) {
    console.error("create_order", error);
    const known = DB_ERRORS.find(([k]) => error?.message?.includes(k));
    // „out of stock: slug“ a „unavailable: slug“: říct, o který produkt jde a kolik je skladem.
    const m = /^(out of stock|unavailable): (\S+)/.exec(error?.message ?? "");
    if (m) {
      const p = await getProduct(m[2]);
      let name = p ? productName(p) : m[2];
      if (!p) {
        const { data: row } = await db.from("products").select("line, variant").eq("slug", m[2]).maybeSingle();
        if (row) name = productName(row as { line: Product["line"]; variant: string });
      }
      if (m[1] === "out of stock") {
        const qty = p?.stockQty ?? null;
        return { ok: false, error: `${name}: skladem ${qty === null ? "není požadované množství" : qty <= 0 ? "teď není" : `jen ${Math.floor(qty)} ks`}. Upravte prosím množství v košíku.` };
      }
      return { ok: false, error: `${name} už není v nabídce. Odeberte ho prosím z košíku.` };
    }
    return { ok: false, error: known?.[1] ?? "Objednávku se nepodařilo uložit. Zkuste to znovu nebo zavolejte." };
  }
  const r = data as { order_number: string; total_czk: number; points_earned: number };

  // Předplatné: založit po první objednávce. Chyba předplatného objednávku nezruší.
  let subscriptionResult: { token: string; nextDate: string } | undefined;
  if (subscribe) {
    const { data: sub, error: subError } = await db.rpc("create_subscription", {
      p_sub: {
        ...order,
        interval_days: subscribe.intervalDays,
        weekday: subscribe.weekday,
        first_date: subscribe.firstDate,
        order_number: r.order_number,
        preview: subscribe.plan?.preview ?? true,
        daily_grams: subscribe.plan?.dailyGrams ? Math.round(subscribe.plan.dailyGrams) : null,
      },
      p_items: subscriptionItems(items, subscribe),
    });
    if (subError || !sub) console.error("create_subscription", subError);
    else {
      const sr = sub as { token: string; next_date: string };
      subscriptionResult = { token: sr.token, nextDate: sr.next_date };
    }
  }

  // E-maily: zákazníkovi potvrzení, prodejně upozornění, případně předplatné. Chyba e-mailu objednávku nezruší.
  const o = await sendNewOrderEmails(db, r.order_number, settings);
  if (o && subscriptionResult && subscribe) {
    try {
      await sendEmail(
        db,
        o.customer_email,
        subscriptionCreated(o, settings, { intervalDays: subscribe.intervalDays, weekday: subscribe.weekday, nextDate: subscriptionResult.nextDate, manageUrl: `${SITE_URL}/predplatne/${subscriptionResult.token}` }),
        "predplatne-zalozeno",
        o.id,
      );
    } catch (e) {
      console.error("subscription e-mail", e);
    }
  }

  const analyticsOrder = o ? {
    transaction_id: o.order_number,
    value: Math.max(0, o.total_czk - o.shipping_czk),
    shipping: o.shipping_czk,
    items: o.items.map(({ name, qty, unit_price_czk }) => ({ name, qty, unit_price_czk })),
  } : undefined;
  return { ok: true, orderNumber: r.order_number, totalCzk: r.total_czk, pointsEarned: r.points_earned, analyticsOrder, subscription: subscriptionResult };
}

export type CouponPreview = { ok: true; code: string; discountCzk: number; label: string } | { ok: false; error: string };

/** Náhled slevového kódu v pokladně. Rozhoduje ale až create_order. */
export async function previewCoupon(code: string, subtotalCzk: number): Promise<CouponPreview> {
  const db = getSupabase();
  if (!db) return { ok: false, error: "Slevové kódy fungují až s databází." };
  const { data, error } = await db.rpc("check_coupon", { p_code: code, p_subtotal: Math.round(subtotalCzk) });
  if (error || !data) return { ok: false, error: "Kód se nepodařilo ověřit." };
  const r = data as { error?: string; code?: string; discount?: number; label?: string };
  if (r.error) return { ok: false, error: r.error };
  return { ok: true, code: r.code!, discountCzk: r.discount!, label: r.label! };
}

/** Kolik Kostiček má zákazník s tímto e-mailem. */
export async function loyaltyBalance(email: string): Promise<number> {
  if (!email.includes("@")) return 0;
  const db = await getAuthSupabase();
  const { data: { user } } = await db.auth.getUser();
  if (!user?.email || user.email.trim().toLowerCase() !== email.trim().toLowerCase()) return 0;
  const { data } = await db.rpc("loyalty_balance");
  return typeof data === "number" ? data : 0;
}

/** Plán přichází z prohlížeče: tvar ověřit, ať rozbitá data nezastaví objednávku (bez plánu = běžné předplatné). */
function cleanPlan(p: PlanHandoff | undefined): PlanHandoff | undefined {
  if (!p || typeof p !== "object" || !Array.isArray(p.lines) || !Array.isArray(p.b)) return undefined;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return {
    ...p,
    lines: p.lines.filter((l) => l && typeof l.slug === "string" && Number.isFinite(l.qty)),
    keep: strings(p.keep),
    aOnly: strings(p.aOnly),
    once: p.once && typeof p.once === "object" ? p.once : {},
    preview: p.preview !== false,
  };
}

/**
 * Položky předplatného z košíku a plánu: balení na víc dodávek z plánu (plan.once) chodí samy každou N. dodávku
 * (every_nth = kdy docházejí; zákazník to vidí už v kalkulačce i v e-mailu před dodávkou),
 * střídání masa (A jen v košíku, B jen v příští dodávce, ostatní v obou) a „jen každou N.“ bez plánu.
 * Co je v košíku navíc k plánu, jde jen do první objednávky, pokud ho zákazník nechce v každé dodávce (keep).
 */
function subscriptionItems(cart: { product_slug: string; qty: number }[], sub: { everyNth: Record<string, number>; plan?: PlanHandoff }) {
  const plan = sub.plan;
  const nth = (n: unknown) => (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 12 ? (n as number) : 1);
  const rotating = Boolean(plan && plan.b.length > 0);
  const planned = (slug: string) => plan?.lines.find((l) => l.slug === slug)?.qty ?? 0;
  const items = plan
    ? cart.flatMap((i) => {
        const qty = plan.keep.includes(i.product_slug) ? i.qty : Math.min(i.qty, planned(i.product_slug));
        return qty >= 1 ? [{ ...i, qty }] : [];
      })
    : cart;
  const out: { product_slug: string; qty: number; every_nth: number; rotation: "A" | "B" | null; once: boolean }[] = items.map((i) => {
    const once = plan?.once[i.product_slug];
    return {
      product_slug: i.product_slug,
      qty: i.qty,
      every_nth: once ? nth(once) : (sub.everyNth[i.product_slug] ?? 1),
      // Dřív jen nabídka v e-mailu (once); teď se balení, které dochází, přidá do dodávky samo.
      rotation: rotating && plan!.aOnly.includes(i.product_slug) && !plan!.keep.includes(i.product_slug) ? "A" : null,
      once: false,
    };
  });
  if (out.length === 0) return cart.map((i) => ({ ...i, every_nth: 1, rotation: null, once: false }));
  if (rotating) {
    for (const b of plan!.b.slice(0, 20)) {
      const qty = Math.floor(Number(b.qty));
      if (typeof b.slug === "string" && /^[a-z0-9-]{1,80}$/.test(b.slug) && qty >= 1 && qty <= 99) out.push({ product_slug: b.slug, qty, every_nth: 1, rotation: "B", once: false });
    }
  }
  return out;
}
