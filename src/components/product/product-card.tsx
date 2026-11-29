import { AnalyticsProductLink } from "@/components/analytics/analytics-event";
import { analyticsItem } from "@/lib/analytics";
import { Clock } from "lucide-react";
import { CardBuy } from "@/components/cart/card-buy";
import { ProductImage } from "@/components/product/product-image";
import { Flag, StockStatus } from "@/components/ui/badge";
import { KIND_INFO, STORAGE_LABEL, productName, type ProductKind, type Product } from "@/lib/catalog";
import { kindTone } from "@/lib/kind-tone";
import { formatPct, formatPrice, formatWeight } from "@/lib/format";
import { stockState } from "@/lib/stock";

/**
 * Karta produktu podle design/components/product-card.tsx: bílá s linkou, fotka 200 px vyříznutá,
 * praporky přilepené vlevo, cena vlevo dole, množství a Do košíku vpravo dole. Horní část karty je odkaz na detail.
 */
export function ProductCard({ product, priority, listId = "catalog" }: { product: Product; priority?: boolean; listId?: string }) {
  const href = `/produkt/${product.slug}`;
  const onSale = product.originalPriceCzk !== undefined && product.originalPriceCzk > product.priceCzk;
  const stock = stockState(product);
  const unavailable = stock.state === "out";
  const byWeight = product.unit === "kg";
  const tone = kindTone(product);
  const flags = [product.isNew ? ("new" as const) : null, onSale ? ("sale" as const) : null].filter((f): f is "new" | "sale" => f !== null);

  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-card border border-line bg-white text-left shadow-card transition-[border-color,box-shadow] duration-300 ease-in-out hover:border-green hover:shadow-card-hover">
      {unavailable && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center gap-3.5 rounded-card bg-overlay pt-20 text-center text-price text-white" aria-hidden>
          <Clock className="size-14" strokeWidth={1.25} />
          Naskladňujeme
        </div>
      )}

      {/* Podkategorie masa: barevný proužek nahoře a štítek. */}
      {tone && <span className={`absolute inset-x-0 top-0 z-20 h-1.5 ${tone.bar}`} aria-hidden />}
      {(flags.length > 0 || product.meatPct !== undefined || product.benefit || tone) && (
        <div className="absolute top-4 left-3 z-20 grid justify-items-start gap-1.25">
          {tone && <span className={`inline-block rounded-full px-2.5 py-1 text-[11px]/[14px] font-bold tracking-wide uppercase ${tone.chip}`}>{KIND_INFO[product.kind as ProductKind].title}</span>}
          {flags.map((kind) => (
            <Flag key={kind} kind={kind} />
          ))}
          {product.meatPct !== undefined && <Flag kind="favourite">{`${formatPct(product.meatPct)} masa`}</Flag>}
          {product.benefit && <Flag kind="favourite">{product.benefit}</Flag>}
        </div>
      )}

      <div className="border-b border-line bg-white p-4">
        <ProductImage product={product} sizes="(min-width: 62rem) 380px, (min-width: 30rem) 50vw, 100vw" priority={priority} />
      </div>

      <div className="flex flex-1 flex-col px-5 pt-4 pb-5">
        <h3 className="mb-1.5 line-clamp-2 text-heading-md text-ink">
          {/* after: roztáhne odkaz přes fotku a text, patička s nákupem zůstává nad ním */}
          <AnalyticsProductLink href={href} item={analyticsItem(product)} listId={listId} className="transition-colors duration-300 after:absolute after:inset-x-0 after:top-0 after:bottom-20 after:z-10 group-hover:text-brick-text">
            {productName(product)}
          </AnalyticsProductLink>
        </h3>
        <p className="mb-1.25 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small">
          <span>{byWeight ? "na váhu" : formatWeight(product.weightGrams)}</span>
          <span>{STORAGE_LABEL[product.storage]}</span>
          <StockStatus stock={stock} />
        </p>
        
        <div className="mt-auto flex items-end justify-between gap-2.5 pt-2.5">
          <div>
            <div className="text-small whitespace-nowrap text-muted">{onSale ? <s className="font-normal">{formatPrice(product.originalPriceCzk!)}</s> : null}</div>
            <div className={`font-display text-[1.375rem] leading-none font-black whitespace-nowrap ${onSale ? "text-brick-text" : "text-green"}`}>
              {formatPrice(product.priceCzk)}
              {byWeight && <span className="text-small font-normal text-muted">/kg</span>}
            </div>
          </div>
          {byWeight ? <p className="relative z-20 text-small text-muted">V prodejně na váhu</p> : <CardBuy product={product} />}
        </div>
      </div>
    </article>
  );
}
