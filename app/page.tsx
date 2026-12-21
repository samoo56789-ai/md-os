import Link from "next/link";
import { getAds, getChannels, getPrograms, getProducts, getSettings } from "@/lib/data";
import { calcMargin, summarize } from "@/lib/margin";
import { analyze } from "@/lib/ads";
import { pct, num, wonShort } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [products, channels, programs, opts, ads] = await Promise.all([
    getProducts(), getChannels(), getPrograms(), getSettings(), getAds(),
  ]);

  const chMap = new Map(channels.map((c) => [c.id, c]));
  const rows = products
    .map((p) => {
      const c = chMap.get(p.channelId) ?? channels[0];
      return c ? { p, m: calcMargin(p, c, opts, programs) } : null;
    })
    .filter(Boolean) as { p: any; m: any }[];
  const sum = summarize(rows);
  const danger = opts.dangerBelow ?? 0.15;
  const breakeven = sum.breakevenRoas || 0;

  const underLine = rows
    .filter((r) => r.m.marginRate < danger)
    .sort((a, b) => a.m.marginRate - b.m.marginRate);

  const analyzed = analyze(ads, breakeven);
  const latest = new Map<string, (typeof analyzed)[number]>();
  for (const a of analyzed) latest.set(a.media, a);

  return (
    <div className="space-y-5">
      <h1 className="text-lg font-semibold">대시보드</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card label="상품" value={num(sum.count) + "건"} href="/products" />
        <Card label="평균 마진율" value={pct(sum.marginRate)}
          tone={sum.marginRate < danger ? "bad" : sum.marginRate < 0.3 ? "warn" : "good"} href="/products" />
        <Card label="손익분기 ROAS" value={Math.round(breakeven * 100) + "%"}
          sub={`공헌마진 ${pct(sum.contributionRate)}`} href="/ads" />
        <Card label={`마진 ${pct(danger, 0)} 미만`} value={num(underLine.length) + "건"}
          tone={underLine.length ? "bad" : "good"} href="/products" />
      </div>

      {underLine.length > 0 && (
        <section className="card">
          <h2 className="mb-1 text-sm font-semibold text-red-700">
            하한선 미만 — 슈퍼적립 · 슈퍼특가 진행 불가
          </h2>
          <p className="mb-3 text-xs text-slate-500">마진 낮은 순 10건</p>
          <table className="w-full">
            <thead><tr>
              <th className="th">상품</th><th className="th">채널</th>
              <th className="th text-right">정상가</th><th className="th text-right">마진율</th>
            </tr></thead>
            <tbody>
              {underLine.slice(0, 10).map(({ p, m }) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="td">{p.name}</td>
                  <td className="td text-slate-500">{chMap.get(p.channelId)?.name ?? "-"}</td>
                  <td className="td text-right">{num(p.listPrice)}</td>
                  <td className="td text-right font-semibold text-red-600">{pct(m.marginRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {underLine.length > 10 && (
            <p className="mt-2 text-xs text-slate-500">외 {underLine.length - 10}건</p>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="mb-3 text-sm font-semibold">매체별 최신 달</h2>
        {latest.size === 0 ? (
          <p className="text-sm text-slate-400">
            <Link className="underline" href="/ads">광고 실적</Link>을 먼저 넣으세요.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {[...latest.values()].map((a) => (
              <div key={a.media} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{a.media}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    a.signal === "감액" ? "bg-red-50 text-red-700"
                      : a.signal === "증액" ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"}`}>{a.signal}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {a.year}-{String(a.month).padStart(2, "0")} · 광고비 {wonShort(a.spend)}
                </div>
                <div className="mt-2 flex gap-4 text-sm tabular-nums">
                  <span>평균 <b className={a.roas < breakeven ? "text-red-600" : "text-emerald-700"}>
                    {Math.round(a.roas * 100)}%</b></span>
                  <span>한계 <b className={
                    a.marginalRoas == null ? "text-slate-400"
                      : a.marginalRoas < breakeven ? "text-red-600" : "text-emerald-700"}>
                    {a.marginalRoas == null ? "-" : Math.round(a.marginalRoas * 100) + "%"}</b></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Card({ label, value, sub, tone, href }: {
  label: string; value: string; sub?: string;
  tone?: "good" | "warn" | "bad"; href: string;
}) {
  const c = tone === "bad" ? "text-red-600" : tone === "warn" ? "text-amber-700"
    : tone === "good" ? "text-emerald-700" : "text-slate-900";
  return (
    <Link href={href} className="card transition hover:border-slate-400">
      <div className="label">{label}</div>
      <div className={`stat ${c}`}>{value}</div>
      {sub && <div className="mt-1 text-[11px] text-slate-500">{sub}</div>}
    </Link>
  );
}
