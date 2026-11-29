import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Beef, Bone, Cookie, CookingPot, Droplet, MapPin, Soup, type LucideIcon } from "lucide-react";
import { ClubCta } from "@/components/home/club-cta";
import { DoseTeaser } from "@/components/home/dose-teaser";
import { PromoTile } from "@/components/home/promo-tile";
import { ProductGrid } from "@/components/product/product-grid";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button";
import { LinkArrow } from "@/components/ui/link-arrow";
import { Logo } from "@/components/ui/logo";
import { LINES, LINE_INFO, productName, type LineSlug } from "@/lib/catalog";
import { calculate, newAnimal } from "@/lib/barf";
import { getProducts } from "@/lib/products";
import { SITE_URL } from "@/lib/seo";
import { isCampaignScheduled, isChristmasActive, storefrontDate } from "@/lib/seasonal";
import { getSettings } from "@/lib/settings";

/** Ikona řady, dokud řada nemá fotku produktu. */
const LINE_ICON: Record<LineSlug, LucideIcon> = { barf: Soup, maso: Beef, kosti: Bone, mlsky: Cookie, navic: Droplet, granule: CookingPot };

/** Teplé odstíny dlaždic kategorií, aby řada nepůsobila jednolitě. */
const TILE_TONE = ["bg-cream", "bg-sand", "bg-sage", "bg-clay", "bg-stone", "bg-sand"];

export default async function HomePage() {
  const [products, { shop, loyalty, club, subscription, campaign, seasonalAppearance }] = await Promise.all([getProducts(), getSettings()]);
  const business = {
    "@context": "https://schema.org",
    "@type": "PetStore",
    name: shop.name,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/dokosti-new.svg`,
    telephone: shop.phone.startsWith("[") ? undefined : shop.phone,
    email: shop.email.includes("@") ? shop.email : undefined,
    address: shop.address.startsWith("[") ? undefined : { "@type": "PostalAddress", streetAddress: shop.address, addressLocality: shop.city, addressCountry: "CZ" },
  };
  const featured = products.filter((p) => p.inStock && p.unit !== "kg").slice(0, 8);
  // Cena za den: nejlevnější kilo BARF směsi skladem × orientační dávka dospělého psa 15 kg (jen maso, bez doplňků).
  const DOG_KG = 15;
  const dailyGrams = calculate({ ...newAnimal("pes"), weightKg: DOG_KG }).dailyGrams;
  const perKg = products
    .filter((p) => p.line === "barf" && p.inStock && (p.unit === "kg" || p.weightGrams >= 100))
    .map((p) => (p.unit === "kg" ? p.priceCzk : (p.priceCzk * 1000) / p.weightGrams));
  const dailyCost = perKg.length > 0 ? { perDay: Math.ceil((Math.min(...perKg) * dailyGrams) / 1000), dogKg: DOG_KG, dailyGrams } : null;
  // Akční produkty skladem se střídají s cenou za den.
  const sales = products
    .filter((p) => p.inStock && p.unit !== "kg" && p.originalPriceCzk !== undefined && p.originalPriceCzk > p.priceCzk)
    .slice(0, 3)
    .map((p) => ({ href: `/produkt/${p.slug}`, name: productName(p), image: p.image, price: p.priceCzk, original: p.originalPriceCzk! }));
  const today = storefrontDate();
  const christmas = isChristmasActive(seasonalAppearance.christmasMode, today);
  const activeCampaign = campaign.enabled && Boolean(campaign.title) && isCampaignScheduled(campaign, today);
  const campaignProduct = activeCampaign ? products.find((p) => p.slug === campaign.productSlug && p.inStock) : undefined;
  const autoSale = sales[0];
  const campaignTone = campaign.tone === "green" ? "bg-sage" : campaign.tone === "cream" ? "bg-white" : "bg-sand";
  const heroTile = "relative flex min-h-[380px] flex-col overflow-hidden rounded-panel p-6 sm:p-8 md:row-span-2 lg:col-span-2 lg:min-h-[440px]";
  const lineImage = (slug: LineSlug) => products.find((p) => p.line === slug && p.image);
  const address = shop.address.startsWith("[") ? null : shop.address;
  const phone = shop.phone.startsWith("[") ? null : shop.phone;
  const known = shop.openingHours.filter((h) => !h.hours.startsWith("["));
  // Dokud nejsou doplněné otevírací hodiny, neukazujeme ani samotné „Ne zavřeno“.
  const hours = known.some((h) => h.hours !== "zavřeno") ? known : [];

  return (
    <>
      <JsonLd data={business} />

      {/* Hero: krátký text vlevo, mozaika vpravo. Lidé nakupují očima, textu je málo. */}
      <section className={`bg-paper px-5 pt-6 ${christmas ? "pb-4" : "pb-10"}`}>
        <div className="mx-auto grid w-full max-w-site gap-4 md:grid-cols-3 md:grid-rows-[minmax(180px,auto)_minmax(180px,auto)]">
          {activeCampaign ? (
            <div className={`${heroTile} isolate justify-center ${campaignTone}`}>
              {campaign.backgroundUrl && (
                <>
                  <Image
                    src={campaign.backgroundUrl}
                    alt=""
                    fill
                    preload
                    sizes="(min-width: 75rem) 790px, (min-width: 62rem) 66vw, (min-width: 48rem) 33vw, 100vw"
                    className="-z-20 object-cover"
                    style={{ objectPosition: campaign.backgroundPosition }}
                  />
                  <div aria-hidden className="absolute inset-0 -z-10" style={{ backgroundColor: "black", opacity: campaign.overlay / 100 }} />
                </>
              )}
              <div className="flex flex-col items-start gap-5 lg:flex-row lg:items-center">
                <div className={`grid max-w-[28rem] min-w-0 justify-items-start gap-4 [overflow-wrap:anywhere] ${campaign.backgroundUrl ? "rounded-card bg-paper p-5 sm:p-6" : ""}`}>
                  <h1 className="font-display text-display-xl leading-none text-ink">{campaign.title}</h1>
                  {campaign.description && <p>{campaign.description}</p>}
                  {campaignProduct && <p className="font-display text-xl font-bold">{campaignProduct.priceCzk} Kč</p>}
                  <ButtonLink href={campaignProduct ? `/produkt/${campaignProduct.slug}` : campaign.href} variant="action" size="md" className="max-w-full whitespace-normal text-left">
                    {campaign.cta} <ArrowRight className="size-4 shrink-0" aria-hidden />
                  </ButtonLink>
                </div>
                {!campaign.backgroundUrl && campaignProduct?.image && (
                  <div className="relative h-36 w-full max-w-80 flex-1 basis-36 rounded-card bg-white lg:ml-auto lg:h-64 lg:basis-48">
                    <Image src={campaignProduct.image} alt="" fill sizes="320px" className="object-contain p-3" />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className={`${heroTile} bg-cream`}>
              <div className="relative z-10 flex max-w-[440px] flex-col items-start gap-4 lg:max-w-[48%]">
                <p className="text-eyebrow font-bold text-brick-text">Poctivé krmení pro psy a kočky</p>
                <h1 className="font-display text-[3rem] leading-none font-extrabold text-ink lg:text-[3.8rem]">Láska ke psům <span className="text-brick-text">až do kosti!</span></h1>
                <p>Mražené BARF směsi, maso, kosti a pamlsky. Na prodejně v Kladně i s doručením.</p>
                <ButtonLink href="/rada/barf" variant="action" size="md">Nakupovat <ArrowRight className="size-4" aria-hidden /></ButtonLink>
              </div>
              <div className="relative mt-4 min-h-[210px] flex-1 lg:absolute lg:inset-y-8 lg:right-4 lg:mt-0 lg:w-[49%]">
                {autoSale ? <Link href={autoSale.href} className="group flex h-full min-h-[240px] flex-col items-start justify-center gap-2 overflow-hidden rounded-panel bg-sand p-5 text-ink">
                  <span className="rounded-full bg-brick px-3 py-1 text-small font-bold">Právě v nabídce</span>
                  {autoSale.image && <span className="relative block h-28 w-full rounded-card bg-white"><Image src={autoSale.image} alt="" fill sizes="300px" className="object-contain p-2"/></span>}
                  <span className="font-display text-2xl font-extrabold leading-tight">{autoSale.name}</span>
                  <span className="font-display text-xl font-bold">{autoSale.price} Kč</span>
                  <span className="inline-flex items-center gap-2 rounded-full bg-green px-4 py-2 text-small font-bold text-cream">Nakoupit v akci <ArrowRight className="size-4" aria-hidden/></span>
                </Link> : <><div className="absolute inset-4 rounded-[45%_55%_55%_45%] bg-sage" aria-hidden />
                <Image src="/foto/psi-u-misky-ilustrace-v2.webp" alt="Vendy a Aron u misky" fill priority sizes="(min-width: 62rem) 420px, 85vw" className="object-contain" /></>}
              </div>
            </div>
          )}
          <div className="grid min-h-[180px] md:col-span-2 lg:col-span-1">
            <PromoTile daily={dailyCost} sales={sales} />
          </div>
          <Link href="/krmeni-na-miru" className="group flex min-h-[180px] flex-col items-start justify-center gap-2 rounded-panel bg-olive p-6 text-ink shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover md:col-span-2 lg:col-span-1">
            <span className="font-display text-[1.75rem] leading-tight font-extrabold">Krmení na míru</span>
            <span className="text-small leading-snug">Zjistěte, jaké krmení vyhovuje vašemu psovi, a sestavte mu balíček na míru. {subscription.enabled ? "Objednejte jednorázově nebo pravidelně každých 14 či 30 dní." : "Objednejte si krmení jednorázově."}</span>
            <span className="mt-2 inline-flex items-center gap-2 rounded-full bg-green px-4 py-2 text-small font-bold text-cream">Spočítat dávku <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
          </Link>
        </div>
        {christmas && (
          <div className="christmas-gift-scene mx-auto max-w-site" aria-hidden="true">
            <div className="christmas-presents">
              <span className="christmas-present christmas-present-tall"><i /></span>
              <span className="christmas-present christmas-present-wide"><i /></span>
              <span className="christmas-present christmas-present-small"><i /></span>
            </div>
          </div>
        )}
      </section>

      {/* Kategorie: velké dlaždice, jen název. */}
      <section className="px-5 pb-14">
        <ul className="mx-auto flex max-w-site flex-wrap justify-center gap-4">
          {LINES.map((slug, i) => {
            const line = LINE_INFO[slug];
            const photo = lineImage(slug);
            const Icon = LINE_ICON[slug];
            return (
              <li key={slug} className="w-[calc((100%-1rem)/2)] sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-5rem)/6)]">
                <Link href={`/rada/${slug}`} className="group flex flex-col gap-2.5">
                  <span className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-panel ${photo?.image ? "border border-line bg-white" : TILE_TONE[i % TILE_TONE.length]} transition-shadow duration-300 group-hover:shadow-card-hover`}>
                    {photo?.image ? (
                      <Image src={photo.image} alt="" fill sizes="(min-width: 62rem) 190px, 45vw" className="object-contain p-7" />
                    ) : (
                      <Icon className="size-14 text-green" strokeWidth={1.5} aria-hidden />
                    )}
                  </span>
                  <span className="text-center font-display text-[1.125rem] font-bold text-ink group-hover:text-brick-text">{line.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="oblibene" className="border-y border-line bg-white px-5 py-14">
        <div className="mx-auto max-w-site">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-display-md text-ink md:text-[2rem]">Nejoblíbenější</h2>
            <LinkArrow href="/rada/barf">Celá nabídka</LinkArrow>
          </div>
          <ProductGrid products={featured} columns={4} listId="featured_products" />
        </div>
      </section>

      {/* Jediná zelená sekce na stránce. */}
      <section id="krmeni-na-miru" className="bg-cream px-5 py-14">
        <div className="mx-auto flex max-w-site flex-col overflow-hidden rounded-[28px] bg-green text-cream md:flex-row">
          <div className="relative min-h-64 bg-white md:w-5/12">
            <Image src="/maskot/vendy-vaha.webp" alt="Vendy pomáhá s krmnou dávkou" fill sizes="(min-width: 48rem) 500px, 100vw" className="object-contain p-5" />
          </div>
          <div className="flex flex-1 flex-col gap-5 p-8 md:p-10">
            <div>
              <p className="text-eyebrow text-ochre uppercase">Krmení na míru</p>
              <h2 className="mt-1.5 font-display text-display-md text-white md:text-[2rem]">Kolik váží váš pes?</h2>
            </div>
            <DoseTeaser />
          </div>
        </div>
      </section>

      <section id="klub-dokosti" className="px-5 py-12">
        <div className="mx-auto grid max-w-site items-center gap-6 rounded-panel bg-cream p-7 md:grid-cols-[1fr_2fr] md:p-10">
          <div className="relative min-h-60 rounded-panel bg-white">
            <Image src="/maskot/vendy-pozdrav.webp" alt="Vendy vás vítá v klubu" fill sizes="(min-width: 768px) 350px, 90vw" className="object-contain p-5" />
          </div>
          <div>
            <p className="text-eyebrow text-brick-text">Klub Dokosti</p>
            <h2 className="mt-2 font-display text-display-lg text-ink">Každý nákup se počítá!</h2>
            <p className="mt-2">Jeden účet pro e-shop i prodejnu. Registrace je zdarma.</p>
            <ul className="my-5 grid gap-3 sm:grid-cols-2">
              {loyalty.enabled && <li className="rounded-card bg-white p-4"><strong>Kostičky za nákupy</strong><p className="text-small">Proměňte nasbírané Kostičky ve slevu.</p></li>}
              {loyalty.enabled && club.registrationPoints > 0 && <li className="rounded-card bg-white p-4"><strong>{club.registrationPoints} Kostiček na uvítanou</strong><p className="text-small">Bonus po dokončení registrace.</p></li>}
              <li className="rounded-card bg-white p-4"><strong>Profil mazlíčka</strong><p className="text-small">Uložte si údaje pro krmení na míru.</p></li>
              <li className="rounded-card bg-white p-4"><strong>Rychlejší objednávky</strong><p className="text-small">Přehled nákupů a předvyplněné údaje.</p></li>
            </ul>
            <div className="flex flex-wrap gap-3"><ClubCta registration /><ClubCta /></div>
          </div>
        </div>
      </section>

      <section id="prodejna" className="px-5 py-14">
        <div className="mx-auto grid max-w-site gap-4 md:grid-cols-3">
          <div className="flex min-h-64 items-center justify-center rounded-panel bg-stone md:col-span-2">
            <Logo variant="barevne" width={340} className="max-w-[85%]" />
          </div>
          <div className="flex flex-col gap-3.5 rounded-panel border border-line bg-white p-7">
            <h2 className="font-display text-[1.75rem] text-ink">Prodejna {shop.city}</h2>
            <div className="flex items-start gap-2 text-body">
              <MapPin className="mt-1 size-4 shrink-0 text-brick" strokeWidth={1.75} aria-hidden />
              <span>{address ? `${address}, ${shop.city}` : `${shop.city}, adresu brzy doplníme`}</span>
            </div>
            {hours.length > 0 && (
              <ul className="text-body">
                {hours.map((h) => (
                  <li key={h.days}>
                    <strong>{h.days}</strong> {h.hours}
                  </li>
                ))}
              </ul>
            )}
            {phone && (
              <a href={`tel:${phone.replace(/\s+/g, "")}`} className="font-semibold text-green">
                {phone}
              </a>
            )}
            <ButtonLink href="/kontakt" size="sm" className="mt-auto self-start">
              Jak k nám
            </ButtonLink>
          </div>
        </div>
      </section>
      <section id="ze-zivota-dokosti" className="bg-cream px-5 py-12">
        <div className="mx-auto max-w-site">
          <p className="text-center text-eyebrow text-brick-text">Ze života Dokosti</p>
          <h2 className="mb-6 text-center font-display text-display-lg">Svět Vendy a Arona</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["/foto/pes-u-misky-dokosti.jpg","Čas na krmení"],
              ["/maskot/vendy-miska.webp","Vendy a její miska"],
              ["/maskot/cerveny-taska.webp","Aron na nákupech"],
              ["/foto/psi-u-misky-ilustrace-v2.webp","Naši dva parťáci"],
            ].map(([src,alt])=><div key={src} className="relative aspect-square overflow-hidden rounded-card bg-white"><Image src={src} alt={alt} fill sizes="(min-width:768px) 280px, 45vw" className={src.endsWith(".jpg")?"object-cover":"object-contain p-4"} /></div>)}
          </div>
        </div>
      </section>
    </>
  );
}
