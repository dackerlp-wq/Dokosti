import { timingSafeEqual } from "node:crypto";
import { getSupabase } from "@/lib/supabase/server";

export function isSecret(actual: string | null, expected: string | undefined) {
  if (!actual || !expected) return false;
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function normalizeEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function ecomailListId() {
  const id = Number(process.env.ECOMAIL_LIST_ID);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function ecomailRequest(path: string, method = "GET", body?: object) {
  const key = process.env.ECOMAIL_API_KEY;
  if (!key) throw new Error("Ecomail API is unavailable");
  return fetch(`https://api2.ecomailapp.cz${path}`, {
    method,
    headers: { key, Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
}

export async function ecomailRpc(name: string, args: Record<string, unknown>) {
  const db = getSupabase();
  const secret = process.env.CRON_SECRET;
  if (!db || !secret) throw new Error("Ecomail database is unavailable");
  const { data, error } = await db.rpc(name, { ...args, p_secret: secret });
  if (error) throw new Error(`Ecomail database operation failed (${error.code})`);
  return data;
}

export async function syncEcomail(email: string | null = null) {
  const listId = ecomailListId();
  if (!listId || !process.env.ECOMAIL_API_KEY) return { configured: false, processed: 0, failed: 0 };

  const jobs = await ecomailRpc("ecomail_claim", { p_email: email }) as {
    email: string; granted: boolean; revision: string; lease_until: string;
  }[];
  const results = await Promise.allSettled(jobs.map(async (job) => {
    const response = job.granted
      ? await ecomailRequest(`/lists/${listId}/subscribe`, "POST", {
          subscriber_data: { email: job.email },
          update_existing: false,
          skip_confirmation: false,
          resubscribe: false,
          trigger_autoresponders: false,
        })
      : await ecomailRequest(`/lists/${listId}/unsubscribe`, "DELETE", { email: job.email });
    if (!response.ok && (job.granted || response.status !== 404)) {
      throw new Error(`Ecomail API returned ${response.status}`);
    }
    if (job.granted) {
      const result = await response.json();
      const status = Number(result.subscriber_data?.status);
      if (status === 2 || status === 4 || status === 5) {
        await ecomailRpc("ecomail_revoke", {
          p_email: job.email, p_queue: true, p_revision: job.revision,
        });
      }
    }
    await ecomailRpc("ecomail_finish", {
      p_email: job.email, p_revision: job.revision, p_lease_until: job.lease_until,
    });
  }));

  const failed = results.filter((result) => result.status === "rejected").length;
  if (failed) console.error("Ecomail contact synchronization failed", { failed });
  return { configured: true, processed: results.length - failed, failed };
}
