import { isSecret, syncEcomail } from "@/lib/ecomail";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !isSecret(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  try {
    const summary = await syncEcomail();
    return Response.json(summary, { status: summary.failed ? 503 : 200 });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
