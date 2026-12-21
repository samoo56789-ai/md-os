"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl py-10">
      <h1 className="mb-2 text-lg font-semibold">데이터를 불러오지 못했습니다</h1>
      <p className="mb-4 text-sm text-slate-600">
        대개는 Supabase 연결 설정 문제입니다. 아래 두 가지를 확인하세요.
      </p>
      <ol className="mb-5 list-decimal space-y-2 pl-5 text-sm text-slate-700">
        <li>
          Vercel &gt; 프로젝트 &gt; Settings &gt; Environment Variables 에
          <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_URL</code>
          과
          <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 text-xs">SUPABASE_SERVICE_ROLE_KEY</code>
          가 들어 있는지
        </li>
        <li>
          Supabase SQL Editor 에서
          <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 text-xs">schema.sql</code> →
          <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 text-xs">seed.sql</code>
          순서로 실행했는지
        </li>
      </ol>
      <button className="btn-primary" onClick={reset}>다시 시도</button>
      <pre className="mt-5 overflow-x-auto rounded bg-slate-100 p-3 text-xs text-slate-600">
        {error.message}
      </pre>
    </div>
  );
}
