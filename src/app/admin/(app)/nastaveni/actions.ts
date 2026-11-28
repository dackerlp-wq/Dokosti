"use server";

import { revalidatePath } from "next/cache";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/settings";
import { isCalendarDate } from "@/lib/seasonal";
import { logActivity } from "@/lib/activity";
import { getAdmin, getAuthSupabase } from "@/lib/supabase/auth";

export type SettingsState = { ok?: true; error?: string } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string, fallback = 0) => {
  const n = Number(str(fd, k).replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
};
const numOrNull = (fd: FormData, k: string) => (str(fd, k) === "" ? null : num(fd, k));
const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const days = (fd: FormData, k: string) => fd.getAll(k).map(Number).filter((d) => d >= 0 && d <= 6);

/** Uloží jednu sekci nastavení (shop / shipping / payment / pages). */
export async function saveSettings(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const admin = await getAdmin();
  if (!admin?.isManager) return { error: "Nastavení může měnit jen správce." };
  const section = str(fd, "section") as keyof Settings;
  let value: Settings[keyof Settings];

  switch (section) {
    case "campaign": {
      const href = str(fd, "href");
      const startsOn = str(fd, "startsOn");
      const endsOn = str(fd, "endsOn");
      const repeatsYearly = bool(fd, "repeatsYearly");
      const enabled = bool(fd, "enabled");
      const title = str(fd, "title").slice(0, 90);
      const tone = str(fd, "tone");
      const backgroundPosition = str(fd, "backgroundPosition");
      const backgroundUrl = str(fd, "backgroundUrl");
      const storagePrefix = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") + "/storage/v1/object/public/product-images/";
      if (!/^\/(?![\/\\])[^\\\s]*$/.test(href)) return { error: "Zadejte interní odkaz začínající /." };
      if ([startsOn, endsOn].some((date) => date && !isCalendarDate(date))
        || (repeatsYearly && (!startsOn || !endsOn))
        || (!repeatsYearly && startsOn && endsOn && startsOn > endsOn)) {
        return { error: "Zkontrolujte platnost kampaně. Pro každoroční kampaň vyplňte obě data." };
      }
      if (enabled && !title) return { error: "Zadejte nadpis kampaně." };
      if (backgroundUrl && (!backgroundUrl.startsWith(storagePrefix)
        || !/^campaign-background-[a-f0-9-]{36}\.(jpg|png|webp)$/.test(backgroundUrl.slice(storagePrefix.length)))) {
        return { error: "Nahrajte obrázek pomocí pole pro pozadí kampaně." };
      }
      value = {
        enabled, title, href, startsOn, endsOn, repeatsYearly, backgroundUrl,
        description: str(fd, "description").slice(0, 240),
        cta: str(fd, "cta").slice(0, 50) || DEFAULT_SETTINGS.campaign.cta,
        productSlug: str(fd, "productSlug").slice(0, 160),
        tone: ["orange", "green", "cream"].includes(tone) ? tone : "orange",
        backgroundPosition: ["left", "center", "right"].includes(backgroundPosition) ? backgroundPosition : "center",
        overlay: Math.min(100, Math.max(0, Math.round(numOrNull(fd, "overlay") ?? DEFAULT_SETTINGS.campaign.overlay))),
      };
      break;
    }
    case "seasonalAppearance": {
      const christmasMode = str(fd, "christmasMode");
      if (!["off", "on", "auto"].includes(christmasMode)) return { error: "Zvolte režim vánočního vzhledu." };
      value = { christmasMode };
      break;
    }
    case "shop": {
      const openingHours = fd
        .getAll("oh_days")
        .map((d, i) => ({ days: String(d).trim(), hours: String(fd.getAll("oh_hours")[i] ?? "").trim() }))
        .filter((o) => o.days);
      value = {
        name: str(fd, "name") || DEFAULT_SETTINGS.shop.name,
        slogan: str(fd, "slogan"),
        address: str(fd, "address"),
        city: str(fd, "city"),
        phone: str(fd, "phone"),
        email: str(fd, "email"),
        ico: str(fd, "ico"),
        dic: str(fd, "dic"),
        vatPayer: bool(fd, "vatPayer"),
        openingHours,
      };
      break;
    }
    case "shipping": {
      const base = (id: string) => ({
        enabled: bool(fd, `${id}_enabled`),
        name: str(fd, `${id}_name`),
        description: str(fd, `${id}_description`),
        priceCzk: num(fd, `${id}_priceCzk`),
        freeFromCzk: numOrNull(fd, `${id}_freeFromCzk`),
        minOrderCzk: num(fd, `${id}_minOrderCzk`),
      });
      value = {
        odber: base("odber"),
        rozvoz: { ...base("rozvoz"), days: days(fd, "rozvoz_days"), window: str(fd, "rozvoz_window") },
        prepravce: { ...base("prepravce"), shipDays: days(fd, "prepravce_shipDays") },
      };
      break;
    }
    case "payment":
      value = {
        karta: { enabled: bool(fd, "karta_enabled"), description: str(fd, "karta_description") },
        prevod: { enabled: bool(fd, "prevod_enabled"), description: str(fd, "prevod_description"), bankAccount: str(fd, "prevod_bankAccount") },
        hotove: { enabled: bool(fd, "hotove_enabled"), description: str(fd, "hotove_description") },
      };
      break;
    case "pages":
      value = { about: str(fd, "about"), terms: str(fd, "terms"), privacy: str(fd, "privacy") };
      break;
    case "loyalty":
      value = {
        enabled: bool(fd, "enabled"),
        czkPerPoint: Math.max(1, num(fd, "czkPerPoint", 10)),
        redeemStep: Math.max(1, num(fd, "redeemStep", 100)),
        redeemValueCzk: Math.max(1, num(fd, "redeemValueCzk", 50)),
      };
      break;
    case "subscription":
      value = {
        enabled: bool(fd, "enabled"),
        discountPct: Math.min(50, Math.max(0, Math.round(num(fd, "discountPct", 0)))),
        pointsBonusPct: Math.min(50, Math.max(0, Math.round(num(fd, "pointsBonusPct", 5)))),
        reminderDaysBefore: Math.min(14, Math.max(1, Math.round(num(fd, "reminderDaysBefore", 3)))),
        cutoffDaysBefore: Math.min(7, Math.max(0, Math.round(num(fd, "cutoffDaysBefore", 1)))),
      };
      if (value.cutoffDaysBefore >= value.reminderDaysBefore) return { error: "E-mail musí chodit dřív, než vzniká objednávka." };
      break;
    case "pos":
      value = { autoPrint: bool(fd, "autoPrint"), receiptFooter: str(fd, "receiptFooter").slice(0, 200) };
      break;
    case "club":
      value = {
        registrationPoints: Math.max(0, Math.round(num(fd, "registrationPoints"))),
        petPoints: Math.max(0, Math.round(num(fd, "petPoints"))),
        petPointsMax: Math.max(0, Math.round(num(fd, "petPointsMax"))),
        termsVersion: str(fd, "termsVersion").slice(0, 40) || DEFAULT_SETTINGS.club.termsVersion,
      };
      break;
    case "stock":
      value = {
        deadDays: Math.min(730, Math.max(7, Math.round(num(fd, "deadDays", 90)))),
        slowDays: Math.min(730, Math.max(7, Math.round(num(fd, "slowDays", 180)))),
        reorderDays: Math.min(365, Math.max(7, Math.round(num(fd, "reorderDays", 60)))),
        leadDays: Math.min(90, Math.max(0, Math.round(num(fd, "leadDays", 14)))),
      };
      break;
    case "notifications":
      value = { dailyDigest: bool(fd, "dailyDigest"), email: str(fd, "email").slice(0, 120) };
      break;
    default:
      return { error: "Neznámá sekce." };
  }

  const db = await getAuthSupabase();
  const { error } = await db.from("settings").upsert({ key: section, value });
  if (error) return { error: error.message };
  await logActivity(db, admin, { kind: "nastaveni.ulozeno", subject: "settings", subjectId: section, text: `Nastavení: uložena sekce ${section}` });
  revalidatePath("/", "layout");
  return { ok: true };
}
