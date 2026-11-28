import { ecomailListId, ecomailRequest, ecomailRpc, isSecret, normalizeEmail } from "@/lib/ecomail";

export async function POST(request: Request) {
  const listId = ecomailListId();
  const secret = process.env.ECOMAIL_WEBHOOK_SECRET;
  const bearer = request.headers.get("authorization");
  const token = bearer?.startsWith("Bearer ") ? bearer.slice(7) : new URL(request.url).searchParams.get("token");
  if (!isSecret(token, secret)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  if (!listId || !process.env.ECOMAIL_API_KEY) return Response.json({ ok: false }, { status: 503 });

  const body = await request.json().catch(() => null);
  const payload = body?.payload;
  const email = normalizeEmail(payload?.email);
  const status = Number(payload?.status_code);
  if (!email || !Number.isInteger(status)) return Response.json({ ok: false }, { status: 400 });
  if (Number(payload.listId) !== listId || ![2, 4, 5].includes(status)) {
    return Response.json({ ok: true });
  }

  try {
    // An older webhook can arrive after the subscriber has changed state again.
    const response = await ecomailRequest(`/lists/${listId}/subscriber/${encodeURIComponent(email)}`);
    if (response.status === 404) return Response.json({ ok: true });
    if (!response.ok) return Response.json({ ok: false }, { status: 503 });
    const current = await response.json();
    if ([2, 4, 5].includes(Number(current.subscriber?.status))) {
      await ecomailRpc("ecomail_revoke", { p_email: email, p_queue: false, p_revision: null });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
