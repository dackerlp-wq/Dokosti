import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Obnovuje přihlášení (Supabase cookies) na stránkách administrace. */
export async function proxy(request: NextRequest) {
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
  if (process.env.DOKOSTI_COMING_SOON !== "false" && !path.startsWith("/admin") && !path.startsWith("/auth/") && path !== "/jiz-brzy" && path !== "/api/launch-waitlist") {
    const { data: admin } = user ? await supabase.from("admins").select("role").eq("user_id", user.id).maybeSingle() : { data: null };
    if (admin?.role !== "spravce") {
      const url = request.nextUrl.clone();
      url.pathname = "/jiz-brzy";
      url.search = "";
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
