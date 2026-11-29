import { copyCampaignParams } from "@/lib/campaign-params";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Obnovuje přihlášení (Supabase cookies) na stránkách administrace. */
export async function proxy(request: NextRequest) {
  if (["/api/webhooks/ecomail", "/api/cron/ecomail"].includes(request.nextUrl.pathname)) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const path = request.nextUrl.pathname;
  const { data: { user } } = await supabase.auth.getUser();
  if (path.startsWith("/admin") || path.startsWith("/auth/") || path === "/api/launch-waitlist") return response;
  const { data: launchSetting } = await supabase.from("settings").select("value").eq("key","comingSoon").maybeSingle();
  const comingSoon = launchSetting?.value?.enabled === true || (launchSetting?.value?.enabled !== false && process.env.DOKOSTI_COMING_SOON !== "false");
  if (!comingSoon && path === "/jiz-brzy") {
    const url = request.nextUrl.clone(); url.pathname = "/"; url.search = "";
    copyCampaignParams(request.nextUrl.searchParams, url.searchParams);
    const redirect = NextResponse.redirect(url,307);
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    redirect.headers.set("Cache-Control","private, no-store");
    return redirect;
  }
  if (comingSoon && path !== "/jiz-brzy") {
    const { data: admin } = user ? await supabase.from("admins").select("role").eq("user_id", user.id).maybeSingle() : { data: null };
    if (admin?.role !== "spravce") {
      const url = request.nextUrl.clone();
      const campaignContact = request.nextUrl.searchParams.get("ecmid");
      url.pathname = "/jiz-brzy";
      url.search = "";
      if (campaignContact) url.searchParams.set("ecmid", campaignContact);
      copyCampaignParams(request.nextUrl.searchParams, url.searchParams);
      const blocked = request.method === "GET" || request.method === "HEAD" ? NextResponse.redirect(url, 307) : new NextResponse("Prodej připravujeme", { status: 403 });
      response.cookies.getAll().forEach(cookie => blocked.cookies.set(cookie));
      blocked.headers.set("Cache-Control", "private, no-store");
      return blocked;
    }
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|maskot/|foto/|robots.txt).*)"] };
