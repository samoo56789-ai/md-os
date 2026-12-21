import { NextRequest, NextResponse } from "next/server";
import { COOKIE, token } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const pw = String(form.get("password") ?? "");
  const ok = pw.length > 0 && pw === (process.env.SITE_PASSWORD ?? "");

  const url = req.nextUrl.clone();
  url.search = "";
  url.pathname = ok ? "/" : "/login";
  const res = NextResponse.redirect(url, { status: 303 });
  if (ok) {
    res.cookies.set(COOKIE, token(), {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return res;
}
