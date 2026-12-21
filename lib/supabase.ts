import { createClient } from "@supabase/supabase-js";

/**
 * 서버 전용 클라이언트.
 * service_role 키는 절대 클라이언트로 내보내지 않습니다.
 * (모든 페이지가 서버 컴포넌트 / 서버 액션에서만 이 클라이언트를 씁니다)
 */
export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "환경변수가 없습니다. Vercel > Settings > Environment Variables 에 " +
        "NEXT_PUBLIC_SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 를 넣으세요."
    );
  }
  return createClient(url, key, { auth: { persistSession: false } });
}
