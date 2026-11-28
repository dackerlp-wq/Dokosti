import { isSecret, syncEcomail } from "@/lib/ecomail";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !isSecret(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  try {
    const deadline = Date.now() + 42_000;
    const summary = { configured: true, processed: 0, failed: 0 };
    for (let batch = 0; batch < 8 && Date.now() < deadline; batch += 1) {
      const result = await syncEcomail();
      summary.configured = result.configured;
      summary.processed += result.processed;
      summary.failed += result.failed;
      if (result.processed + result.failed < 10 || result.failed) break;
    }
    return Response.json(summary, { status: summary.configured && !summary.failed ? 200 : 503 });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
