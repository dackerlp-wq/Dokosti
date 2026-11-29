import Image from "next/image";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/layout/cookie-consent";
import { Logo } from "@/components/ui/logo";
import { WaitlistForm } from "./waitlist-form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Již brzy", description: "Dokosti – přirozená výživa pro psy a kočky. Přihlaste se k oznámení o otevření." };

export default function ComingSoon() {
  return <main className="flex min-h-screen flex-col bg-paper px-5 text-ink">
    <header className="mx-auto flex w-full max-w-site items-center justify-between py-6"><Logo variant="barevne" width={168} /><span className="rounded-full bg-sage px-4 py-2 text-small font-bold">Už se to chystá!</span></header>
    <section className="mx-auto grid w-full max-w-site flex-1 items-center gap-6 py-8 md:grid-cols-2 md:py-14">
      <div className="rounded-panel bg-cream p-7 sm:p-12">
        <span className="inline-block rounded-full bg-olive px-4 py-1.5 text-small font-bold text-ink">JIŽ BRZY</span>
        <h1 className="mt-5 font-display text-[clamp(2.6rem,5vw,4.3rem)] leading-[1.04] font-extrabold">Něco dobrého se chystá do vaší misky<span className="text-brick">!</span></h1>
        <p className="mt-5 text-lg">Poctivé krmení, BARF a dobroty pro vaše čtyřnohé parťáky. Připravujeme pro vás Dokosti.</p>
        <div className="mt-7"><WaitlistForm /></div>
      </div>
      <div className="relative min-h-[300px] overflow-hidden rounded-panel bg-sand md:min-h-[530px]">
        <span className="absolute left-6 top-6 z-10 rounded-full bg-brick px-5 py-2 font-bold text-ink">Láska až do kosti.</span>
        <Image src="/foto/psi-u-misky-ilustrace-v2.webp" alt="Vendy a Aron u misky" fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-contain p-6 pt-16"/>
      </div>
    </section>
    <footer className="mx-auto flex w-full max-w-site flex-wrap justify-between gap-3 border-t border-line py-5 text-small text-muted"><span>© Dokosti · Poctivé do kosti.</span><div className="flex flex-wrap gap-x-4 gap-y-2"><CookieSettingsButton /><Link href="/admin/login" className="underline">Administrace</Link></div></footer>
  </main>;
}