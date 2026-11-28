"use client";

import Image from "next/image";
import { useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";

/** Nahraje fotku do bucketu product-images a uloží veřejnou URL do skrytého inputu. */
const IMAGE_EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function ImageUpload({ name, initialUrl, slug, landscape = false, onBusyChange }: {
  name: string;
  initialUrl: string | null;
  slug: string;
  landscape?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setError(null);
    const ext = IMAGE_EXTENSIONS[file.type];
    if (!ext || file.size > 5 * 1024 * 1024 || file.size === 0) {
      setError("Vyberte obrázek ve formátu JPG, PNG nebo WebP o velikosti nejvýše 5 MB.");
      return;
    }
    setBusy(true);
    onBusyChange?.(true);
    try {
      const path = `${slug}-${crypto.randomUUID()}.${ext}`;
      const storage = getBrowserSupabase().storage.from("product-images");
      const { error } = await storage.upload(path, file, { contentType: file.type });
      if (error) throw error;
      setUrl(storage.getPublicUrl(path).data.publicUrl);
    } catch (error) {
      setError("Nahrání se nepovedlo." + (error instanceof Error ? " " + error.message : ""));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={url} />
      <div className={`relative w-full overflow-hidden rounded-card bg-paper ${landscape ? "aspect-video" : "aspect-square"}`}>
        {url ? (
          <Image src={url} alt="" fill sizes="300px" className="object-cover" unoptimized />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">Bez fotky</div>
        )}
      </div>
      <input type="file" aria-label={landscape ? "Nahrát pozadí kampaně" : "Nahrát fotku produktu"} accept="image/jpeg,image/png,image/webp" onChange={onChange} disabled={busy} className="text-sm" />
      <p className="text-small text-muted">{landscape ? "Na šířku, ideálně 1600 × 900 px" : "Čtvercová, ideálně 1600 × 1600 px"}, do 5 MB. {busy && "Nahrávám…"}</p>
      {error && <p className="text-sm text-brick-text">{error}</p>}
      {url && (
        <button type="button" disabled={busy} onClick={() => setUrl("")} className="text-small font-semibold text-brick-text hover:underline">
          Odebrat fotku
        </button>
      )}
    </div>
  );
}
