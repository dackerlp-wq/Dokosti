import { getAuthSupabase, requireManager as requireLaunchManager } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";
import type { Metadata } from "next";
import { SettingsForms } from "@/components/admin/settings-forms";
import { getSettings } from "@/lib/settings";
import { requireManager } from "@/lib/supabase/auth";

export const metadata: Metadata = { title: "Nastavení" };

export default async function SettingsPage() {
  await requireManager();
  const settings = await getSettings();
  const db = await getAuthSupabase();
  const { data: launchSetting } = await db.from("settings").select("value").eq("key","comingSoon").maybeSingle();
  const enabled = launchSetting?.value?.enabled === true || (launchSetting?.value?.enabled !== false && process.env.DOKOSTI_COMING_SOON !== "false");
  async function saveLaunchMode(formData: FormData) {
    "use server";
    await requireLaunchManager();
    const client = await getAuthSupabase();
    const { error } = await client.from("settings").upsert({key:"comingSoon",value:{enabled:formData.get("enabled")==="on"}},{onConflict:"key"});
    if (error) throw new Error("Režim se nepodařilo uložit.");
    revalidatePath("/admin/nastaveni");
    revalidatePath("/");
  }
  return (
    <>
      <h1>Nastavení</h1>
      <p className="mt-1 text-sm text-muted">Změny se na webu projeví hned po uložení.</p>
      <section className="mt-5 max-w-3xl rounded-card border border-line bg-white p-5">
        <h2>Provoz e-shopu</h2>
        <p className="mt-2 font-semibold text-green">Aktuální stav: {enabled ? "Již brzy – veřejný prodej vypnutý" : "Ostrý e-shop"}</p>
        <form action={saveLaunchMode} className="mt-4 grid gap-4">
          <label className="flex items-start gap-3"><input type="checkbox" name="enabled" defaultChecked={enabled} className="mt-1 size-5 min-h-0 shrink-0 accent-brick"/> <span><strong>Režim „Již brzy“</strong><br/>Veřejnost vidí předstartovní stránku, správce má přístup do celého e-shopu.</span></label>
          <button className="w-fit rounded-control bg-brick px-5 py-3 font-bold text-ink">Uložit režim e-shopu</button>
          <p className="text-small text-muted">Vypnutím režimu zpřístupníte e-shop veřejnosti. E-maily se tím automaticky neodesílají.</p>
        </form>
      </section>
      <div className="mt-5">
        <SettingsForms settings={settings} />
      </div>
      <section className="mt-8 max-w-3xl rounded-card border border-line bg-white p-4">
        <h2 className="text-[18px]">Zálohy a data</h2>
        <p className="mt-1 text-sm text-muted">
          Databáze běží v Supabase, které dělá denní zálohy samo. Pro vlastní kopii (účetní, přechod jinam, klid v duši) si stáhněte všechna data najednou. Soubory z úložiště (fotky, dokumenty) v exportu nejsou, zůstávají v Supabase Storage.
        </p>
        <a href="/admin/export/zaloha.json" className="text-button mt-3 inline-flex min-h-9 items-center rounded-control border border-green px-3 text-green">
          Stáhnout zálohu dat (JSON)
        </a>
        <p className="mt-3 text-small text-muted">
          Osobní údaje zákazníka, který o to požádá, anonymizujete na jeho kartě (Zákazníci → detail → Anonymizovat). Doklady zůstanou, jméno a kontakty se přepíší.
        </p>
      </section>
    </>
  );
}
