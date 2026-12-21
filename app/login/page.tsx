export default function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; e?: string }>;
}) {
  return (
    <div className="mx-auto mt-24 max-w-sm">
      <h1 className="mb-1 text-lg font-semibold">MD 판단 OS</h1>
      <p className="mb-6 text-sm text-slate-500">
        원가·마진 자료입니다. 비밀번호를 입력하세요.
      </p>
      <form action="/api/login" method="post" className="card space-y-3">
        <input type="hidden" name="next" value="" />
        <input
          className="inp"
          type="password"
          name="password"
          placeholder="비밀번호"
          autoFocus
          required
        />
        <button className="btn-primary w-full" type="submit">
          들어가기
        </button>
      </form>
    </div>
  );
}
