"use client";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { trackAnalytics } from "@/lib/analytics";

export function ClubCta({registration=false}: {registration?:boolean}) {
  const href=registration?"/registrace":"/klub";
  function track(){
    trackAnalytics("club_cta_click", { placement: "homepage_club", destination: href });
  }
  return <ButtonLink href={href} onClick={track} variant={registration?"action":"secondary"} size="md">{registration?"Přidat se zdarma":"Všechny výhody"} <ArrowRight className="size-4" aria-hidden /></ButtonLink>;
}
