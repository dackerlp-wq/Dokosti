"use client";
import { useState } from "react";
import { trackAnalytics } from "@/lib/analytics";
export function WaitlistForm() {
  const [status,setStatus] = useState<"idle"|"sending"|"done"|"error">("idle");
  return status === "done" ? <div role="status" className="rounded-card bg-sage p-5 font-bold">Máme vás na seznamu! Děkujeme, ozveme se při otevření.</div> : <form className="grid gap-3" onSubmit={async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus("sending");
    try {
      const res = await fetch("/api/launch-waitlist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:form.get("email"),consent:form.get("consent")==="on",marketingConsent:form.get("marketing")==="on"})});
      if (res.ok) trackAnalytics("generate_lead", { lead_source: "launch_waitlist" });
      setStatus(res.ok?"done":"error");
    } catch { setStatus("error"); }
  }}>
    <label htmlFor="launch-email" className="font-bold">Buďte první, kdo se dozví o otevření.</label>
    <input id="launch-email" name="email" type="email" autoComplete="email" maxLength={254} required placeholder="Váš e-mail" className="min-h-14 rounded-control bg-white px-4"/>
    <label className="flex items-start gap-2 text-small"><input name="consent" required type="checkbox" className="mt-1 size-4 min-h-0 shrink-0 accent-brick"/> Souhlasím se zpracováním e-mailu značkou Dokosti za účelem jednorázového oznámení o spuštění e-shopu. Souhlas mohu odvolat.</label>
    <label className="flex items-start gap-2 text-small"><input name="marketing" type="checkbox" className="mt-1 size-4 min-h-0 shrink-0 accent-brick"/> Dobrovolně souhlasím také se zasíláním obchodních sdělení Dokosti: novinek, produktů, akcí, soutěží a zákaznických dotazníků. Souhlas mohu kdykoli odvolat.</label>
    <button disabled={status==="sending"} className="min-h-14 rounded-control bg-brick px-5 py-3 font-extrabold text-ink disabled:opacity-60">{status==="sending"?"Ukládáme…":"Dejte mi vědět"}</button>
    <p className="text-small text-muted">Bez marketingového souhlasu vám pošleme pouze oznámení o otevření.</p>
    {status==="error" && <p role="alert" className="font-semibold text-brick-text">Kontakt se nepodařilo uložit. Zkuste to prosím znovu.</p>}
  </form>;
}