import { after, NextResponse } from "next/server";
import { ecomailRpc, normalizeEmail, syncEcomail } from "@/lib/ecomail";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  if (body?.consent !== true || !email) return NextResponse.json({ ok: false }, { status: 400 });

  try {
    await ecomailRpc("ecomail_waitlist_signup", { p_email: email, p_marketing: body.marketingConsent === true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  if (body.marketingConsent === true) {
    after(async () => {
      try {
        await syncEcomail(email);
      } catch {
        console.error("Ecomail waitlist synchronization failed");
      }
    });
  }
  return NextResponse.json({ ok: true });
}
