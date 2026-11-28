import { getAdmin } from "@/lib/supabase/auth";
import Link from "next/link";
import { Snowflake } from "lucide-react";
import { CartProvider } from "@/components/cart/cart-context";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { AnnouncementBar } from "@/components/ui/announcement-bar";
import { buildCategoryMenu } from "@/lib/menu";
import { getProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { isChristmasActive, storefrontDate } from "@/lib/seasonal";

/** Katalog se přegeneruje nejpozději za minutu po změně v administraci. */
export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  // Do prohlížeče jde jen to, co košík a hledání potřebují; dlouhé texty by zbytečně zvětšily každou stránku.
  const [full, { seasonalAppearance }] = await Promise.all([getProducts(), getSettings()]);
  const admin = await getAdmin();
  const closed = process.env.DOKOSTI_SALES_OPEN !== "true";
  const prelaunch = closed && !admin?.isManager;
  const christmas = isChristmasActive(seasonalAppearance.christmasMode, storefrontDate());
  const products = full.map((p) => ({ ...p, intro: "", composition: "", storageNote: "", dosage: "" }));
  const menu = buildCategoryMenu(full);
  return (
    <CartProvider products={products}>
      <div className="flex flex-1 flex-col bg-paper" data-storefront-theme={christmas ? "christmas" : undefined}>
        <AnnouncementBar>
          {christmas && <Snowflake className="christmas-announcement-flake mr-2 inline-block size-4 align-text-bottom" aria-hidden />}
          {prelaunch ? <>Připravujeme otevření · <Link href="/registrace">Buďte u toho jako první</Link></> : closed ? "Administrátorský náhled · veřejný prodej vypnutý" : <>Mražené posíláme na začátku týdne · <Link href="/doprava">Jak doručujeme</Link></>}
        </AnnouncementBar>
        <Header menu={menu} christmas={christmas} prelaunch={prelaunch} />
        <main className={christmas ? "relative flex-1" : "flex-1"}>
          {christmas && <div className="christmas-snow" aria-hidden="true" />}
          {children}
        </main>
        <Footer christmas={christmas} />
      </div>
    </CartProvider>
  );
}
