"use client";

import { useActionState, useState } from "react";
import { saveSettings, type SettingsState } from "@/app/admin/(app)/nastaveni/actions";
import { ImageUpload } from "@/components/admin/image-upload";
import { Button } from "@/components/ui/button";
import { DAY_NAMES_SHORT, type Settings } from "@/lib/settings";

const TABS = [
  { id: "shop", label: "Prodejna" },
  { id: "campaign", label: "Marketingový banner" },
  { id: "seasonalAppearance", label: "Sezónní vzhled" },
  { id: "shipping", label: "Doprava" },
  { id: "payment", label: "Platba" },
  { id: "pages", label: "Texty stránek" },
  { id: "loyalty", label: "Kostičky" },
  { id: "subscription", label: "Předplatné" },
  { id: "pos", label: "Kasa" },
  { id: "club", label: "Klub" },
  { id: "stock", label: "Sklad" },
  { id: "notifications", label: "Upozornění" },
] as const;

export function SettingsForms({ settings }: { settings: Settings }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("shop");
  return (
    <div>
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`text-button inline-flex min-h-8 items-center rounded-full border px-3 ${
              tab === t.id ? "border-green bg-green text-cream" : "border-line bg-paper text-green hover:border-green"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-5 max-w-3xl">
        {tab === "shop" && <ShopForm s={settings.shop} />}
        {tab === "campaign" && <CampaignForm s={settings.campaign} />}
        {tab === "seasonalAppearance" && <SeasonalAppearanceForm s={settings.seasonalAppearance} />}
        {tab === "shipping" && <ShippingForm s={settings.shipping} />}
        {tab === "payment" && <PaymentForm s={settings.payment} />}
        {tab === "pages" && <PagesForm s={settings.pages} />}
        {tab === "loyalty" && <LoyaltyForm s={settings.loyalty} />}
        {tab === "subscription" && <SubscriptionForm s={settings.subscription} />}
        {tab === "pos" && <PosForm s={settings.pos} />}
        {tab === "club" && <ClubForm s={settings.club} />}
        {tab === "stock" && <StockForm s={settings.stock} />}
        {tab === "notifications" && <NotificationsForm s={settings.notifications} />}
      </div>
    </div>
  );
}

function SectionForm({ section, children, busy = false }: { section: string; children: React.ReactNode; busy?: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, null);
  return (
    <form action={action} onSubmit={(event) => { if (busy) event.preventDefault(); }} className="space-y-5">
      <input type="hidden" name="section" value={section} />
      {children}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || busy}>
          {pending ? "Ukládám…" : "Uložit"}
        </Button>
        {state?.ok && <span className="text-sm text-green">Uloženo.</span>}
        {state?.error && (
          <span role="alert" className="text-sm text-brick-text">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}

function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-label text-green">
        {label}
        {hint && <span className="ml-1 normal-case tracking-normal">({hint})</span>}
      </span>
      {children}
    </label>
  );
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 min-h-0 w-auto accent-green" />
      {label}
    </label>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-card border border-line bg-white p-4">
      <legend className="px-1 text-label text-green">{title}</legend>
      {children}
    </fieldset>
  );
}

function ShopForm({ s }: { s: Settings["shop"] }) {
  const rows = [...s.openingHours, { days: "", hours: "" }];
  return (
    <SectionForm section="shop">
      <Card title="Prodejna">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Název">
            <input name="name" defaultValue={s.name} />
          </Field>
          <Field label="Slogan">
            <input name="slogan" defaultValue={s.slogan} />
          </Field>
          <Field label="Ulice a číslo">
            <input name="address" defaultValue={s.address} />
          </Field>
          <Field label="Město">
            <input name="city" defaultValue={s.city} />
          </Field>
          <Field label="Telefon">
            <input name="phone" defaultValue={s.phone} />
          </Field>
          <Field label="E-mail">
            <input name="email" type="text" inputMode="email" defaultValue={s.email} />
          </Field>
          <Field label="IČO">
            <input name="ico" defaultValue={s.ico} />
          </Field>
          <Field label="DIČ" hint="jen plátce DPH">
            <input name="dic" defaultValue={s.dic} />
          </Field>
        </div>
        <div className="mt-3">
          <Check name="vatPayer" label="Jsme plátce DPH (doklady s rozpisem DPH)" defaultChecked={s.vatPayer} />
        </div>
      </Card>
      <Card title="Otevírací doba">
        <p className="mb-2 text-small text-muted">Prázdný řádek se neuloží. Pro přidání vyplňte poslední řádek.</p>
        <div className="space-y-2">
          {rows.map((o, i) => (
            <div key={i} className="grid grid-cols-[1fr_2fr] gap-2">
              <input name="oh_days" defaultValue={o.days} placeholder="Po–Pá" />
              <input name="oh_hours" defaultValue={o.hours} placeholder="9–17 h" />
            </div>
          ))}
        </div>
      </Card>
    </SectionForm>
  );
}

function DaysPicker({ name, selected }: { name: string; selected: number[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => (
        <label key={d} className="flex items-center gap-1 text-sm">
          <input type="checkbox" name={name} value={d} defaultChecked={selected.includes(d)} className="h-4 w-4 min-h-0 w-auto accent-green" />
          {DAY_NAMES_SHORT[d]}
        </label>
      ))}
    </div>
  );
}

function ShippingCard({ id, title, s, children }: { id: string; title: string; s: Settings["shipping"]["odber"]; children?: React.ReactNode }) {
  return (
    <Card title={title}>
      <Check name={`${id}_enabled`} label="Nabízet zákazníkům" defaultChecked={s.enabled} />
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Field label="Název" className="sm:col-span-3">
          <input name={`${id}_name`} defaultValue={s.name} />
        </Field>
        <Field label="Popis pro zákazníka" className="sm:col-span-3">
          <textarea name={`${id}_description`} rows={2} defaultValue={s.description} />
        </Field>
        <Field label="Cena (Kč)">
          <input name={`${id}_priceCzk`} type="number" min={0} defaultValue={s.priceCzk} />
        </Field>
        <Field label="Zdarma od (Kč)" hint="prázdné = nikdy">
          <input name={`${id}_freeFromCzk`} type="number" min={0} defaultValue={s.freeFromCzk ?? ""} />
        </Field>
        <Field label="Minimální objednávka (Kč)">
          <input name={`${id}_minOrderCzk`} type="number" min={0} defaultValue={s.minOrderCzk} />
        </Field>
      </div>
      {children}
    </Card>
  );
}

function ShippingForm({ s }: { s: Settings["shipping"] }) {
  return (
    <SectionForm section="shipping">
      <ShippingCard id="odber" title="Osobní odběr" s={s.odber} />
      <ShippingCard id="rozvoz" title="Rozvoz" s={s.rozvoz}>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Rozvozové dny">
            <DaysPicker name="rozvoz_days" selected={s.rozvoz.days} />
          </Field>
          <Field label="Čas rozvozu" hint="zobrazí se u výběru dne">
            <input name="rozvoz_window" defaultValue={s.rozvoz.window} placeholder="16–19 h" />
          </Field>
        </div>
      </ShippingCard>
      <ShippingCard id="prepravce" title="Přepravce" s={s.prepravce}>
        <div className="mt-3">
          <Field label="Dny, kdy odesíláme">
            <DaysPicker name="prepravce_shipDays" selected={s.prepravce.shipDays} />
          </Field>
        </div>
      </ShippingCard>
    </SectionForm>
  );
}

function PaymentForm({ s }: { s: Settings["payment"] }) {
  return (
    <SectionForm section="payment">
      <Card title="Kartou online">
        <Check name="karta_enabled" label="Nabízet" defaultChecked={s.karta.enabled} />
        <Field label="Popis" className="mt-3">
          <input name="karta_description" defaultValue={s.karta.description} />
        </Field>
        <p className="mt-2 text-small text-muted">Zapněte až po napojení platební brány.</p>
      </Card>
      <Card title="Bankovním převodem">
        <Check name="prevod_enabled" label="Nabízet" defaultChecked={s.prevod.enabled} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Číslo účtu" hint="pošle se v potvrzení">
            <input name="prevod_bankAccount" defaultValue={s.prevod.bankAccount} placeholder="123456789/0100" />
          </Field>
          <Field label="Popis">
            <input name="prevod_description" defaultValue={s.prevod.description} />
          </Field>
        </div>
      </Card>
      <Card title="Na místě">
        <Check name="hotove_enabled" label="Nabízet" defaultChecked={s.hotove.enabled} />
        <Field label="Popis" className="mt-3">
          <input name="hotove_description" defaultValue={s.hotove.description} />
        </Field>
      </Card>
    </SectionForm>
  );
}

function PagesForm({ s }: { s: Settings["pages"] }) {
  return (
    <SectionForm section="pages">
      <Card title="O nás">
        <Field label="Text pod nadpisem" hint="odstavce oddělte prázdným řádkem">
          <textarea name="about" rows={5} defaultValue={s.about} />
        </Field>
      </Card>
      <Card title="Obchodní podmínky">
        <textarea name="terms" rows={14} defaultValue={s.terms} placeholder="Dokud je prázdné, na webu je upozornění, že text doplní provozovatel." />
      </Card>
      <Card title="Ochrana osobních údajů">
        <textarea name="privacy" rows={10} defaultValue={s.privacy} />
      </Card>
    </SectionForm>
  );
}

function LoyaltyForm({ s }: { s: Settings["loyalty"] }) {
  return (
    <SectionForm section="loyalty">
      <Card title="Věrnostní Kostičky">
        <Check name="enabled" label="Program je zapnutý" defaultChecked={s.enabled} />
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="1 Kostička za (Kč)">
            <input name="czkPerPoint" type="number" min={1} defaultValue={s.czkPerPoint} />
          </Field>
          <Field label="Uplatnit po (Kostiček)">
            <input name="redeemStep" type="number" min={1} defaultValue={s.redeemStep} />
          </Field>
          <Field label="Hodnota kroku (Kč)">
            <input name="redeemValueCzk" type="number" min={1} defaultValue={s.redeemValueCzk} />
          </Field>
        </div>
        <p className="mt-3 text-small text-muted">
          Teď: 1 Kostička za každých {s.czkPerPoint} Kč, {s.redeemStep} Kostiček = sleva {s.redeemValueCzk} Kč. Kostičky se
          připisují, když objednávku označíte jako doručenou. Zákazník je uplatní v pokladně zadáním svého e-mailu.
        </p>
      </Card>
    </SectionForm>
  );
}

function SubscriptionForm({ s }: { s: Settings["subscription"] }) {
  return (
    <SectionForm section="subscription">
      <Card title="Pravidelný odběr (předplatné)">
        <Check name="enabled" label="Zákazníci si mohou v pokladně nastavit pravidelný odběr" defaultChecked={s.enabled} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Kostičky navíc (%)" hint="z ceny každé dodávky">
            <input name="pointsBonusPct" type="number" min={0} max={50} defaultValue={s.pointsBonusPct} />
          </Field>
          <Field label="Sleva na zboží (%)" hint="0 = bez slevy; místo ní jsou Kostičky">
            <input name="discountPct" type="number" min={0} max={50} defaultValue={s.discountPct} />
          </Field>
          <Field label="E-mail předem (dní)">
            <input name="reminderDaysBefore" type="number" min={1} max={14} defaultValue={s.reminderDaysBefore} />
          </Field>
          <Field label="Objednávka vzniká (dní předem)" hint="uzávěrka změn">
            <input name="cutoffDaysBefore" type="number" min={0} max={7} defaultValue={s.cutoffDaysBefore} />
          </Field>
        </div>
        <p className="mt-3 text-small text-muted">
          Teď: {s.reminderDaysBefore} dny před dodáním přijde zákazníkovi e-mail s obsahem a odkazem Přeskočit nebo Změnit, {s.cutoffDaysBefore}{" "}
          {s.cutoffDaysBefore === 1 ? "den" : "dny"} před dodáním vznikne objednávka a objeví se v Objednávkách i v plánu rozvozu. Platí se za každou
          objednávku zvlášť (převodem nebo při převzetí). Když se objednávku nepodaří vytvořit (zboží není skladem), předplatné se pozastaví a
          přijde vám e-mail.
        </p>
      </Card>
    </SectionForm>
  );
}

function PosForm({ s }: { s: Settings["pos"] }) {
  return (
    <SectionForm section="pos">
      <Card title="Kasa v prodejně">
        <Check name="autoPrint" label="Tisknout účtenku automaticky po každém zaplacení (jinak se kasa zeptá)" defaultChecked={s.autoPrint} />
        <div className="mt-3">
          <Field label="Text na konci účtenky">
            <input name="receiptFooter" defaultValue={s.receiptFooter} />
          </Field>
        </div>
        <p className="mt-3 text-small text-muted">
          Kasa je na adrese /admin/kasa a jde přidat na plochu tabletu jako aplikace. QR platba používá číslo účtu z karty Platba. Účtenky mají řadu U + rok + pořadí.
        </p>
      </Card>
    </SectionForm>
  );
}

function ClubForm({ s }: { s: Settings["club"] }) {
  return (
    <SectionForm section="club">
      <Card title="Klub DoKosti (registrace a věrnostní karta)">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Kostičky za registraci">
            <input name="registrationPoints" type="number" min={0} defaultValue={s.registrationPoints} />
          </Field>
          <Field label="Kostičky za profil zvířete" hint="jen úplný profil">
            <input name="petPoints" type="number" min={0} defaultValue={s.petPoints} />
          </Field>
          <Field label="Odměněných profilů nejvýš">
            <input name="petPointsMax" type="number" min={0} defaultValue={s.petPointsMax} />
          </Field>
        </div>
        <div className="mt-3 max-w-xs">
          <Field label="Verze podmínek" hint="zapisuje se k souhlasu">
            <input name="termsVersion" defaultValue={s.termsVersion} />
          </Field>
        </div>
        <p className="mt-3 text-small text-muted">
          Registrace je na /registrace (jméno, e-mail, kód z e-mailu), pro tablet v prodejně /registrace?kiosk=1 (po dokončení se odhlásí). QR na kartě vede na /k/KÓD,
          karty se tvoří v Admin → Karty. Úplný profil zvířete = druh, jméno, váha a datum narození; odměna za něj se připisuje v účtu.
        </p>
      </Card>
    </SectionForm>
  );
}

function StockForm({ s }: { s: Settings["stock"] }) {
  return (
    <SectionForm section="stock">
      <Card title="Vyhodnocení skladu (přehled Sklad)">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Ležák po (dnech bez prodeje)">
            <input name="deadDays" type="number" min={7} max={730} defaultValue={s.deadDays} />
          </Field>
          <Field label="Pomalé od (dní zásoby)">
            <input name="slowDays" type="number" min={7} max={730} defaultValue={s.slowDays} />
          </Field>
          <Field label="Doobjednat na (dní)" hint="doporučené množství">
            <input name="reorderDays" type="number" min={7} max={365} defaultValue={s.reorderDays} />
          </Field>
          <Field label="Dodací lhůta (dní)" hint="kdy objednat">
            <input name="leadDays" type="number" min={0} max={90} defaultValue={s.leadDays} />
          </Field>
        </div>
        <p className="mt-3 text-small text-muted">
          Ležák je zboží skladem bez prodeje déle než {s.deadDays} dní. Pomalé je zboží, kterého je při současném tempu prodeje na víc než {s.slowDays} dní.
          Docházející se řídí limitem u každého produktu. Období prodejů (30, 90 nebo 365 dní) se přepíná přímo v přehledu.
        </p>
      </Card>
    </SectionForm>
  );
}

function NotificationsForm({ s }: { s: Settings["notifications"] }) {
  return (
    <SectionForm section="notifications">
      <Card title="Ranní e-mail správci">
        <Check name="dailyDigest" label="Posílat každé ráno souhrn: tržby za včerejšek, co je dnes k vyřízení, expirace, splatnosti, úkoly po termínu, kdo má směnu" defaultChecked={s.dailyDigest} />
        <div className="mt-3">
          <Field label="Kam posílat (prázdné = e-mail prodejny z karty Prodejna)">
            <input name="email" type="email" defaultValue={s.email} placeholder="majitel@dokosti.cz" />
          </Field>
        </div>
        <p className="mt-3 text-small text-muted">Odchází s denním cronem kolem 7:00. Stejná upozornění vidíte na Dnes; e-mail je pro dny, kdy se do systému nedostanete.</p>
      </Card>
    </SectionForm>
  );
}

function CampaignForm({ s }: { s: Settings["campaign"] }) {
  const [uploading, setUploading] = useState(false);
  return (
    <SectionForm section="campaign" busy={uploading}>
      <Card title="Hlavní prodejní banner">
        <div className="grid gap-3">
          <Check name="enabled" label="Zapnout kampaň" defaultChecked={s.enabled} />
          <Field label="Nadpis"><input name="title" maxLength={90} defaultValue={s.title} /></Field>
          <Field label="Popis"><textarea name="description" maxLength={240} rows={3} defaultValue={s.description} /></Field>
          <Field label="Text tlačítka"><input name="cta" maxLength={50} defaultValue={s.cta} /></Field>
          <Field label="Interní odkaz" hint="např. /rada/barf"><input name="href" required defaultValue={s.href} /></Field>
          <Field label="Slug produktu" hint="nepovinná část adresy za /produkt/"><input name="productSlug" defaultValue={s.productSlug} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Platí od"><input name="startsOn" type="date" defaultValue={s.startsOn} /></Field>
            <Field label="Platí do"><input name="endsOn" type="date" defaultValue={s.endsOn} /></Field>
          </div>
          <Check name="repeatsYearly" label="Opakovat každý rok" defaultChecked={s.repeatsYearly} />
          <p className="text-small text-muted">Při opakování vyplňte obě data. Použije se den a měsíc a období může přesahovat do ledna. Obě hranice platí včetně.</p>
          <Field label="Barva bez obrázku">
            <select name="tone" defaultValue={s.tone}>
              <option value="orange">Oranžová</option><option value="green">Zelená</option><option value="cream">Krémová</option>
            </select>
          </Field>
          <fieldset className="grid gap-3">
            <legend className="mb-2 text-label text-green">Obrázek na pozadí</legend>
            <ImageUpload name="backgroundUrl" slug="campaign-background" initialUrl={s.backgroundUrl} landscape onBusyChange={setUploading} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Pozice obrázku">
                <select name="backgroundPosition" defaultValue={s.backgroundPosition}>
                  <option value="left">Vlevo</option><option value="center">Na střed</option><option value="right">Vpravo</option>
                </select>
              </Field>
              <Field label="Ztmavení obrázku (%)">
                <input name="overlay" type="number" min={0} max={100} step={1} defaultValue={s.overlay} />
              </Field>
            </div>
          </fieldset>
          <p className="text-small">Aktivní kampaň zabere celou hlavní dlaždici. U dostupného produktu se použije cena z katalogu.</p>
        </div>
      </Card>
    </SectionForm>
  );
}

function SeasonalAppearanceForm({ s }: { s: Settings["seasonalAppearance"] }) {
  return (
    <SectionForm section="seasonalAppearance">
      <Card title="Vánoční vzhled e-shopu">
        <Field label="Režim">
          <select name="christmasMode" defaultValue={s.christmasMode}>
            <option value="off">Vypnuto</option>
            <option value="on">Zapnuto ručně</option>
            <option value="auto">Automaticky každý rok od 1. do 24. prosince</option>
          </select>
        </Field>
        <p className="mt-3 text-small text-muted">Jemný sníh a sváteční dekorace se zobrazují v e-shopu nezávisle na marketingovém banneru.</p>
      </Card>
    </SectionForm>
  );
}
