import { Snowflake, TreePine } from "lucide-react";
import Link from "next/link";
import { ChristmasGifts } from "@/components/layout/christmas-gifts";
import { Logo } from "@/components/ui/logo";
import { getSettings } from "@/lib/settings";
import { CATEGORY_NAV, SITE } from "@/lib/site";

const SERVICE_NAV = [
  { href: "/jak-zacit-s-barfem", label: "Jak začít s BARFem" },
  { href: "/doprava", label: "Doprava a platba" },
  { href: "/pravidelne-dodavky", label: "Pravidelné dodávky" },
  { href: "/klub", label: "Klub DoKosti" },
  { href: "/o-nas", label: "O nás" },
  { href: "/kontakt", label: "Kontakt" },
  { href: "/ucet", label: "Můj účet" },
  { href: "/obchodni-podminky", label: "Obchodní podmínky" },
  { href: "/ochrana-udaju", label: "Ochrana údajů" },
];

/** Nízká zelená patička bez sloupců: řádek řad, řádek servisních odkazů, spodní pruh s logem, telefonem a copyrightem. */
export async function Footer({ christmas = false }: { christmas?: boolean }) {
  const { shop } = await getSettings();
  const phone = shop.phone.startsWith("[") ? null : shop.phone;
  const address = shop.address.startsWith("[") ? shop.city : `${shop.address}, ${shop.city}`;
  return (
    <footer className={`mt-auto rounded-t-[40px] bg-green px-5 pt-12 pb-8 text-center text-cream${christmas ? " christmas-footer" : ""}`}>
      {christmas && (
        <div className="christmas-footer-landscape" aria-hidden="true">
          <div className="christmas-footer-landscape-inner">
            <div className="christmas-evergreens"><i /><i /><i /></div>
            <ChristmasGifts />
          </div>
        </div>
      )}
      <div className="mx-auto max-w-site">
        {christmas && (
          <div className="christmas-footer-ornament" aria-hidden="true">
            <Snowflake className="size-3.5" />
            <TreePine className="size-6" />
            <Snowflake className="size-3.5" />
          </div>
        )}
        <p className="mb-5 font-display text-2xl font-bold text-cream">Láska ke psům až do kosti!</p>
        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-[16px] font-semibold">
          {CATEGORY_NAV.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="hover:underline">
                {i.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/krmeni-na-miru" className="hover:underline">
              Krmení na míru
            </Link>
          </li>
        </ul>
        <ul className="mt-2.5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-small font-semibold text-cream/90">
          {SERVICE_NAV.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="hover:underline">
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-col items-center justify-center gap-3 border-t border-green-hover pt-5 text-small md:flex-row md:gap-5">
          <Logo variant="napis-negativ" width={96} />
          {phone && (
            <a href={`tel:${phone.replace(/\s+/g, "")}`} className="rounded-control bg-cream px-2.5 py-1.25 font-semibold text-green hover:bg-paper">
              {phone}
            </a>
          )}
          <span>
            © {new Date().getFullYear()} {SITE.name} · {address} · IČO {shop.ico}
          </span>
        </div>
      </div>
    </footer>
  );
}
