"use client";

import { useMemo, useState } from "react";
import { calcMargin, type CalcOptions, type ChannelProgram, type ChannelRates, type Product } from "@/lib/margin";
import { won, pct, num } from "@/lib/format";

/**
 * 행사 시뮬레이터
 * 할인·쿠폰·증정·프로그램을 켜 보면서
 *   ① 마진이 하한선(15%) 아래로 내려가는지
 *   ② 손익분기 수량이 몇 개인지
 *   ③ 가용 재고로 행사 기간을 버티는지
 * 를 한 화면에서 봅니다. 신상위크 「목표/가용 건수」가 여기서 나옵니다.
 */
export default function SimulatorClient({
  products, channels, programs, opts,
}: {
  products: Product[]; channels: ChannelRates[];
  programs: ChannelProgram[]; opts: CalcOptions;
}) {
  const [pid, setPid] = useState(products[0]?.id ?? "");
  const base = products.find((p) => p.id === pid);

  const [channelId, setChannelId] = useState(base?.channelId ?? channels[0]?.id ?? "");
  const [discount, setDiscount] = useState((base?.discountRate ?? 0) * 100);
  const [itemCoupon, setItemCoupon] = useState(0);
  const [cartCoupon, setCartCoupon] = useState(0);
  const [giftCost, setGiftCost] = useState(0);
  const [adBudget, setAdBudget] = useState(0);
  const [onPrograms, setOnPrograms] = useState<string[]>([]);

  const [stock, setStock] = useState(0);
  const [days, setDays] = useState(7);
  const [targetQty, setTargetQty] = useState(0);

  // 상품을 바꾸면 그 상품 기준으로 초기화
  function pick(id: string) {
    setPid(id);
    const p = products.find((x) => x.id === id);
    if (p) {
      setChannelId(p.channelId);
      setDiscount(p.discountRate * 100);
      setItemCoupon(0); setCartCoupon(0); setGiftCost(0);
    }
  }

  const ch = channels.find((c) => c.id === channelId) ?? channels[0];
  const chPrograms = programs.filter((g) => g.channelId === ch?.id);

  const sim: Product | null = base && ch ? {
    ...base,
    channelId: ch.id,
    discountRate: discount / 100,
    salePriceOverride: null,
    itemCouponType: itemCoupon ? "%" : "",
    itemCouponValue: itemCoupon / 100,
    cartCouponType: cartCoupon ? "%" : "",
    cartCouponValue: cartCoupon / 100,
    etcCost: (base.etcCost ?? 0) + giftCost,
  } : null;

  const now = sim && ch ? calcMargin(sim, ch, opts, programs) : null;
  const before = base && ch ? calcMargin(base, ch, opts, programs) : null;

  const danger = opts.dangerBelow ?? 0.15;

  const plan = useMemo(() => {
    if (!now) return null;
    const unitProfit = now.profit;
    const unitContribution = now.contributionMargin;
    // 광고 예산을 공헌이익으로 회수하는 데 필요한 수량
    const breakevenQty = unitContribution > 0 ? Math.ceil(adBudget / unitContribution) : Infinity;
    const revenue = targetQty * now.netPrice;
    const profit = targetQty * unitProfit;
    const contribution = targetQty * unitContribution - adBudget;
    const soldOutDay = targetQty > 0 && stock > 0
      ? Math.ceil((stock / targetQty) * days) : null;
    return { unitProfit, unitContribution, breakevenQty, revenue, profit, contribution, soldOutDay };
  }, [now, adBudget, targetQty, stock, days]);

  if (!products.length) {
    return <p className="card text-sm text-slate-500">원가표에 상품을 먼저 넣으세요.</p>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      {/* 입력 */}
      <div className="space-y-4">
        <div className="card space-y-3">
          <h2 className="text-sm font-semibold">① 상품 · 채널</h2>
          <div className="grid grid-cols-2 gap-3">
            <L label="상품">
              <select className="inp" value={pid} onChange={(e) => pick(e.target.value)}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.variant ? ` · ${p.variant}` : ""}
                  </option>
                ))}
              </select>
            </L>
            <L label="채널">
              <select className="inp" value={channelId} onChange={(e) => setChannelId(e.target.value)}>
                {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </L>
          </div>
          {base && (
            <p className="text-xs text-slate-500">
              정상가 {num(base.listPrice)}원 · 원가 {num(base.cost)}원 · 택배 {num(base.shippingCost)}원
              {ch && <> · 수수료 {pct(ch.paymentFee + ch.salesFee + ch.shippingFee, 2)} · 광고 {pct(ch.adRate, 1)}</>}
            </p>
          )}
        </div>

        <div className="card space-y-3">
          <h2 className="text-sm font-semibold">② 혜택</h2>
          <Slider label="할인율" value={discount} set={setDiscount} max={70} unit="%" />
          <Slider label="상품쿠폰" value={itemCoupon} set={setItemCoupon} max={30} unit="%" />
          <Slider label="장바구니쿠폰" value={cartCoupon} set={setCartCoupon} max={30} unit="%" />
          <L label="증정품 원가 (개당, 원)">
            <input className="inp" type="number" value={giftCost}
              onChange={(e) => setGiftCost(Number(e.target.value) || 0)} />
          </L>
          {chPrograms.length > 0 && (
            <div>
              <div className="label mb-1">채널 프로그램</div>
              <div className="flex flex-wrap gap-2">
                {chPrograms.map((g) => {
                  const on = onPrograms.includes(g.id);
                  return (
                    <button key={g.id} type="button"
                      onClick={() => setOnPrograms((s) => on ? s.filter((x) => x !== g.id) : [...s, g.id])}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ring-1 transition ${
                        on ? "bg-slate-900 text-white ring-slate-900"
                           : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"}`}>
                      {g.name} {pct(g.rate, 0)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="card space-y-3">
          <h2 className="text-sm font-semibold">③ 물량 · 광고</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <L label="행사 일수"><input className="inp" type="number" value={days}
              onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))} /></L>
            <L label="목표 건수"><input className="inp" type="number" value={targetQty}
              onChange={(e) => setTargetQty(Number(e.target.value) || 0)} /></L>
            <L label="가용 재고"><input className="inp" type="number" value={stock}
              onChange={(e) => setStock(Number(e.target.value) || 0)} /></L>
            <L label="광고 예산 (원)"><input className="inp" type="number" value={adBudget}
              onChange={(e) => setAdBudget(Number(e.target.value) || 0)} /></L>
          </div>
        </div>
      </div>

      {/* 결과 */}
      <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        {now && before && (
          <>
            <div className={`card ${now.marginRate < danger ? "ring-2 ring-red-300" : ""}`}>
              <div className="label">행사 후 마진율</div>
              <div className={`text-3xl font-semibold tabular-nums ${
                now.marginRate < danger ? "text-red-600"
                  : now.marginRate < 0.3 ? "text-amber-700" : "text-emerald-700"}`}>
                {pct(now.marginRate)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                행사 전 {pct(before.marginRate)} → {now.marginRate < before.marginRate ? "▼" : "▲"}{" "}
                {pct(Math.abs(now.marginRate - before.marginRate))}
              </div>
              {now.marginRate < danger && (
                <p className="mt-3 rounded bg-red-50 px-3 py-2 text-xs text-red-700">
                  ⚠️ 하한선 {pct(danger, 0)} 미만 — 슈퍼적립·슈퍼특가 진행 불가
                </p>
              )}
            </div>

            <div className="card space-y-2 text-sm">
              <Row k="소비자가" v={won(now.cartApplied)} />
              <Row k="총 할인율" v={pct(now.totalDiscountRate)} />
              <Row k="최종가 (VAT 제외)" v={won(now.netPrice)} />
              <hr className="border-slate-100" />
              <Row k="원가" v={won(base!.cost)} dim />
              <Row k="택배비" v={won(base!.shippingCost)} dim />
              <Row k="수수료" v={won(now.fee)} dim />
              {now.programCost > 0 && <Row k="프로그램 부담" v={won(now.programCost)} dim />}
              {giftCost > 0 && <Row k="증정품" v={won(giftCost)} dim />}
              <Row k="광고비" v={won(now.adCost)} dim />
              <hr className="border-slate-100" />
              <Row k="개당 이익" v={won(now.profit)} strong />
              <Row k="개당 공헌이익" v={won(now.contributionMargin)} strong />
              <Row k="손익분기 ROAS" v={Math.round(now.breakevenRoas * 100) + "%"} strong />
            </div>

            {plan && (
              <div className="card space-y-2 text-sm">
                <h3 className="text-sm font-semibold">행사 계획</h3>
                {adBudget > 0 && (
                  <Row k="광고비 회수 수량"
                    v={isFinite(plan.breakevenQty) ? `${num(plan.breakevenQty)}개` : "불가"} />
                )}
                {targetQty > 0 && (
                  <>
                    <Row k="예상 매출 (VAT 제외)" v={won(plan.revenue)} />
                    <Row k="예상 이익" v={won(plan.profit)} strong />
                    <Row k="광고 제외 공헌이익" v={won(plan.contribution)}
                      tone={plan.contribution < 0 ? "bad" : undefined} strong />
                  </>
                )}
                {plan.soldOutDay != null && (
                  <p className={`mt-2 rounded px-3 py-2 text-xs ${
                    plan.soldOutDay < days ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                    {plan.soldOutDay < days
                      ? `⚠️ 재고 ${num(stock)}개로는 ${plan.soldOutDay}일차에 소진 — ${days}일 행사 중 조기종료 위험`
                      : `✅ 재고 ${num(stock)}개로 ${days}일 행사를 버팁니다`}
                  </p>
                )}
                {targetQty > 0 && stock > 0 && stock < targetQty * 1.5 && (
                  <p className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    가용 재고가 목표의 {(stock / targetQty).toFixed(1)}배입니다. 라이브·주말에 몰리니 1.5배 이상을 권합니다.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="label mb-1">{label}</div>{children}</div>;
}

function Slider({ label, value, set, max, unit }: {
  label: string; value: number; set: (n: number) => void; max: number; unit: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="label">{label}</span>
        <span className="text-sm font-medium tabular-nums">{value}{unit}</span>
      </div>
      <input type="range" min={0} max={max} step={1} value={value}
        onChange={(e) => set(Number(e.target.value))} className="w-full accent-slate-900" />
    </div>
  );
}

function Row({ k, v, dim, strong, tone }: {
  k: string; v: string; dim?: boolean; strong?: boolean; tone?: "bad";
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={dim ? "text-xs text-slate-500" : "text-slate-600"}>{k}</span>
      <span className={`tabular-nums ${strong ? "font-semibold" : ""} ${
        tone === "bad" ? "text-red-600" : dim ? "text-slate-500" : ""}`}>{v}</span>
    </div>
  );
}
