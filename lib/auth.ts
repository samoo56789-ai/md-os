import { cookies } from "next/headers";

export const COOKIE = "mdos_auth";

/** 비밀번호를 그대로 쿠키에 넣지 않고, 환경변수와 비교한 결과만 담습니다. */
export function token(): string {
  const pw = process.env.SITE_PASSWORD ?? "";
  let h = 0;
  for (let i = 0; i < pw.length; i++) h = (h * 31 + pw.charCodeAt(i)) | 0;
  return "ok." + Math.abs(h).toString(36);
}

export async function isAuthed(): Promise<boolean> {
  const c = await cookies();
  return c.get(COOKIE)?.value === token();
}
