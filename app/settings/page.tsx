import { getChannels, getPrograms, getSettings } from "@/lib/data";
import { saveChannel, saveSettings } from "../actions";
import { pct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [channels, programs, opts] = await Promise.all([
    getChannels(), getPrograms(), getSettings(),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold">설정</h1>
        <p className="text-sm text-slate-500">
          채널 요율을 바꾸면 그 채널 상품의 마진이 전부 다시 계산됩니다.
        </p>
      </div>

      <section className="card">
        <h2 className="mb-3 text-sm font-semibold">기본값</h2>
        <form action={saveSettings} className="flex flex-wrap items-end gap-3">
          <L label="부가세율 (%)"><input className="inp w-28" name="vat_rate" defaultValue={+(opts.vatRate * 100).toFixed(2)} /></L>
          <L label="기본 목표마진 (%)"><input className="inp w-28" name="default_target_margin" defaultValue={+(opts.defaultTargetMargin * 100).toFixed(2)} /></L>
          <L label="주의 기준 미만 (%)"><input className="inp w-28" name="warn_below" defaultValue={+((opts.warnBelow ?? 0.3) * 100).toFixed(2)} /></L>
          <L label="위험 기준 미만 (%)"><input className="inp w-28" name="danger_below" defaultValue={+((opts.dangerBelow ?? 0.15) * 100).toFixed(2)} /></L>
          <button className="btn-primary" type="submit">저장</button>
        </form>
        <p className="mt-3 text-xs text-slate-500">
          위험 기준 15%는 대표님 지시선입니다 — 슈퍼적립·슈퍼특가 적용 시 이 아래로 내려가는 품목은 진행하지 않습니다.
        </p>
      </section>

      <section className="card">
        <h2 className="mb-3 text-sm font-semibold">채널 요율</h2>
        <div className="space-y-2">
          {channels.map((c) => (
            <form key={c.id} action={saveChannel}
              className="flex flex-wrap items-end gap-2 border-b border-slate-100 pb-2 last:border-0">
              <input type="hidden" name="id" value={c.id} />
              <L label="채널명"><input className="inp w-32" name="name" defaultValue={c.name} /></L>
              <L label="결제 (%)"><input className="inp w-20" name="payment_fee" defaultValue={+(c.paymentFee * 100).toFixed(3)} /></L>
              <L label="판매 (%)"><input className="inp w-20" name="sales_fee" defaultValue={+(c.salesFee * 100).toFixed(3)} /></L>
              <L label="배송 (%)"><input className="inp w-20" name="shipping_fee" defaultValue={+(c.shippingFee * 100).toFixed(3)} /></L>
              <L label="광고 (%)"><input className="inp w-20" name="ad_rate" defaultValue={+(c.adRate * 100).toFixed(3)} /></L>
              <L label="창고 (%)"><input className="inp w-20" name="storage_rate" defaultValue={+(c.storageRate * 100).toFixed(3)} /></L>
              <div className="pb-1 text-xs text-slate-500">
                수수료 합 {pct(c.paymentFee + c.salesFee + c.shippingFee, 2)}
              </div>
              <button className="btn" type="submit">저장</button>
            </form>
          ))}
        </div>
        <form action={saveChannel} className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-200 pt-3">
          <L label="새 채널"><input className="inp w-32" name="name" placeholder="채널명" /></L>
          <L label="결제 (%)"><input className="inp w-20" name="payment_fee" defaultValue={0} /></L>
          <L label="판매 (%)"><input className="inp w-20" name="sales_fee" defaultValue={0} /></L>
          <L label="배송 (%)"><input className="inp w-20" name="shipping_fee" defaultValue={0} /></L>
          <L label="광고 (%)"><input className="inp w-20" name="ad_rate" defaultValue={0} /></L>
          <L label="창고 (%)"><input className="inp w-20" name="storage_rate" defaultValue={0} /></L>
          <button className="btn-primary" type="submit">추가</button>
        </form>
      </section>

      <section className="card">
        <h2 className="mb-2 text-sm font-semibold">채널 프로그램</h2>
        <p className="mb-3 text-xs text-slate-500">
          행사 시뮬레이터에서 켜고 끄면서 마진 영향을 볼 수 있습니다.
        </p>
        <table className="w-full">
          <thead><tr><th className="th">채널</th><th className="th">프로그램</th><th className="th text-right">요율</th><th className="th">성격</th></tr></thead>
          <tbody>
            {programs.map((g) => {
              const c = channels.find((x) => x.id === g.channelId);
              return (
                <tr key={g.id} className="border-t border-slate-100">
                  <td className="td">{c?.name ?? "-"}</td>
                  <td className="td">{g.name}</td>
                  <td className="td text-right">{pct(g.rate, 1)}</td>
                  <td className="td text-slate-500">{g.isDiscount ? "소비자가 할인" : "판매자 부담"}</td>
                </tr>
              );
            })}
            {!programs.length && <tr><td className="td text-slate-400" colSpan={4}>없음</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="label mb-1">{label}</div>{children}</div>;
}
