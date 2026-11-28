import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (body.consent !== true || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ok:false},{status:400});
    const db = getSupabase();
    if (!db) return NextResponse.json({ok:false},{status:503});
    const { error } = await db.from("launch_waitlist").insert({email, marketing_consent: body.marketingConsent === true});
    if (error && error.code !== "23505") return NextResponse.json({ok:false},{status:503});
    return NextResponse.json({ok:true});
  } catch { return NextResponse.json({ok:false},{status:400}); }
}