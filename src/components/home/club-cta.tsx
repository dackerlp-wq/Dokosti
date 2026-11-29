"use client";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { allowsAnalytics, readCookiePreference } from "@/lib/cookie-preferences";

export function ClubCta({registration=false}: {registration?:boolean}) {
  const href=registration?"/registrace":"/klub";
  function track(){
    try {
      if (!process.env.NEXT_PUBLIC_GA_ID || !allowsAnalytics(readCookiePreference())) return;
      const ga=(window as Window & {gtag?: (...args:unknown[])=>void}).gtag;
      ga?.("event","club_cta_click",{placement:"homepage_club",destination:href});
    } catch { /* Navigation must work even without analytics. */ }
  }
  return <ButtonLink href={href} onClick={track} variant={registration?"action":"secondary"} size="md">{registration?"Přidat se zdarma":"Všechny výhody"} <ArrowRight className="size-4" aria-hidden /></ButtonLink>;
}
