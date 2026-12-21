import { getAds, getChannels, getPrograms, getProducts, getSettings } from "@/lib/data";
import { calcMargin, summarize } from "@/lib/margin";
import { analyze } from "@/lib/ads";
import { won, wonShort, num } from "@/lib/format";
import { importAdPaste, saveAdRow, deleteAdRow } from "../actions";

export const dynamic = "force-dynamic";

const SIGNAL: Record<string, string> = {
  증액: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  유지: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  감액: "bg-red-50 text-red-700 ring-1 ring-red-200",
  "-": "text-slate-300",
};

export default async function Page() {
  const [ads, products, channels, programs, opts] = await Promise.all([
    getAds(), getProducts(), getChannels(), getPrograms(), getSettings(),
  ]);

  // 손익분기 ROAS 는 원가표에서 역산합니다 (고정 상수를 쓰지 않습니다)
  const chMap = new Map(channels.map((c) => [c.id, c]));
  const rows = products
    .map((p) => {
      const c = chMap.get(p.channelId) ?? channels[0];
      return c ? { p, m: calcMargin(p, c, opts, programs) } : null;
    })
    .filter(Boolean) as { p: any; m: any }[];
  const sum = summarize(rows);
  const breakeven = sum.breakevenRoas || 0;

  const analyzed = analyze(ads, breakeven);
  const medias = [...new Set(analyzed.map((a) => a.media))];
  const year = new Date().getFullYear();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold">광고 증액 판단기</h1>
        <p className="text-sm text-slate-500">
          평균 ROAS가 아니라 <b>한계 ROAS</b>로 판단합니다. 늘린 돈이 간 자리의 효율입니다.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card">
          <div className="label">손익분기 ROAS (원가표 역산)</div>
          <div className="stat">{Math.round(breakeven * 100)}%</div>
          <div className="mt-1 text-[11px] text-slate-500">
            공헌마진율 {(sum.contributionRate * 100).toFixed(1)}% · 상품 {num(sum.count)}건
          </div>
        </div>
        {medias.map((md) => {
          const list = analyzed.filter((a) => a.media === md);
          const spend = list.reduce((s, x) => s + x.spend, 0);
          const rev = list.reduce((s, x) => s + x.revenue, 0);
          const contrib = list.reduce((s, x) => s + x.contribution, 0);
          return (
            <div key={md} className="card">
              <div className="label">{md} 누계</div>
              <div className="stat">{spend > 0 ? Math.round((rev / spend) * 100) : 0}%</div>
              <div className={`mt-1 text-[11px] ${contrib < 0 ? "text-red-600" : "text-slate-500"}`}>
                광고비 {wonShort(spend)} · 공헌이익 {contrib >= 0 ? "+" : ""}{wonShort(contrib)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full border-collapse">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="th">매체</th><th className="th">월</th>
              <th className="th text-right">광고비</th>
              <th className="th text-right">전환매출</th>
              <th className="th text-right">평균 ROAS</th>
              <th className="th text-right">증감액</th>
              <th className="th text-right">한계 ROAS</th>
              <th className="th text-right">공헌이익</th>
              <th className="th">신호</th><th className="th"></th>
            </tr>
          </thead>
          <tbody>
            {analyzed.map((a) => (
              <tr key={a.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="td">{a.media}</td>
                <td className="td">{a.year}-{String(a.month).padStart(2, "0")}</td>
                <td className="td text-right">{num(a.spend)}</td>
                <td className="td text-right">{num(a.revenue)}</td>
                <td className={`td text-right font-medium ${
                  a.roas < breakeven ? "text-red-600" : "text-emerald-700"}`}>
                  {Math.round(a.roas * 100)}%
                </td>
                <td className={`td text-right text-xs ${
                  (a.deltaSpend ?? 0) > 0 ? "text-slate-700" : "text-slate-400"}`}>
                  {a.deltaSpend == null ? "-" : (a.deltaSpend > 0 ? "+" : "") + num(a.deltaSpend)}
                </td>
                <td className={`td text-right font-semibold ${
                  a.marginalRoas == null ? "text-slate-300"
                    : a.marginalRoas < breakeven ? "text-red-600" : "text-emerald-700"}`}>
                  {a.marginalRoas == null ? "-" : Math.round(a.marginalRoas * 100) + "%"}
                </td>
                <td className={`td text-right ${a.contribution < 0 ? "text-red-600" : ""}`}>
                  {a.contribution >= 0 ? "+" : ""}{num(a.contribution)}
                </td>
                <td className="td">
                  <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${SIGNAL[a.signal]}`}>
                    {a.signal}
                  </span>
                </td>
                <td className="td">
                  <form action={deleteAdRow}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="text-xs text-slate-400 underline hover:text-red-600">삭제</button>
                  </form>
                </td>
              </tr>
            ))}
            {!analyzed.length && (
              <tr><td className="td py-8 text-center text-slate-400" colSpan={10}>
                아래에서 월별 광고 실적을 넣으세요.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 text-sm font-semibold">시트에서 붙여넣기</h2>
          <p className="mb-3 text-xs text-slate-500">
            「월 · 광고비 · 전환매출」 순서로 복사해 붙여넣으세요. 머리글 줄은 알아서 건너뜁니다.
          </p>
          <form action={importAdPaste} className="space-y-2">
            <div className="flex gap-2">
              <select className="inp max-w-[8rem]" name="media" defaultValue="Meta">
                <option>Meta</option><option>Google</option><option>Naver</option>
              </select>
              <input className="inp max-w-[7rem]" name="year" defaultValue={year} />
            </div>
            <textarea className="inp h-32 font-mono text-xs" name="paste"
              placeholder={"1\t1780000\t13414080\n2\t3000000\t15777000"} />
            <button className="btn-primary" type="submit">넣기</button>
          </form>
        </section>

        <section className="card">
          <h2 className="mb-1 text-sm font-semibold">한 줄씩 넣기</h2>
          <p className="mb-3 text-xs text-slate-500">같은 매체·월이면 덮어씁니다.</p>
          <form action={saveAdRow} className="grid grid-cols-2 gap-2">
            <select className="inp" name="media" defaultValue="Meta">
              <option>Meta</option><option>Google</option><option>Naver</option>
            </select>
            <input className="inp" name="year" defaultValue={year} placeholder="연도" />
            <input className="inp" name="month" placeholder="월" />
            <input className="inp" name="spend" placeholder="광고비 (원)" />
            <input className="inp col-span-2" name="revenue" placeholder="전환매출 (원)" />
            <button className="btn-primary col-span-2" type="submit">저장</button>
          </form>
        </section>
      </div>

      <div className="card bg-slate-50 text-xs leading-relaxed text-slate-600">
        <p className="mb-1 font-semibold text-slate-800">신호 기준</p>
        <p>한계 ROAS = (이번달 전환매출 − 지난달) ÷ (이번달 광고비 − 지난달)</p>
        <p className="mt-1">
          손익분기 {Math.round(breakeven * 100)}% 기준 ·
          <b className="text-emerald-700"> 증액</b> {Math.round(breakeven * 140)}% 이상 ·
          <b> 유지</b> {Math.round(breakeven * 100)}% 이상 ·
          <b className="text-red-600"> 감액</b> 그 아래
        </p>
        <p className="mt-1 text-slate-500">
          광고비 변동이 3% 미만인 달은 한계 ROAS를 계산하지 않습니다(의미가 없어서).
        </p>
      </div>
    </div>
  );
}
