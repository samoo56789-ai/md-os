import { NextRequest, NextResponse } from "next/server";

/**
 * 비밀번호 쿠키가 없으면 /login 으로 보냅니다.
 * 토큰 값 자체는 서버에서만 만들 수 있어 추측이 어렵습니다.
 */
function token(pw: string) {
  let h = 0;
  for (let i = 0; i < pw.length; i++) h = (h * 31 + pw.charCodeAt(i)) | 0;
  return "ok." + Math.abs(h).toString(36);
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/login") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }
  const want = token(process.env.SITE_PASSWORD ?? "");
  if (req.cookies.get("mdos_auth")?.value === want) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
