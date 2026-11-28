import { ecomailRequest, isSecret } from "@/lib/ecomail";

export async function GET(request: Request) {
  const secret = process.env.ECOMAIL_SETUP_SECRET;
  if (!secret || !isSecret(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const response = await ecomailRequest("/lists");
  if (!response.ok) return Response.json({ upstreamStatus: response.status }, { status: 502 });
  const lists: { id: number; name: string; double_optin: boolean; from_email: string }[] = await response.json();
  return Response.json(lists.map(({ id, name, double_optin, from_email }) => ({ id, name, double_optin, from_email })));
}
