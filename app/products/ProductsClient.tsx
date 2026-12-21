"use client";

import { useMemo, useState } from "react";
import { calcMargin, summarize, type ChannelProgram, type ChannelRates, type CalcOptions, type Product } from "@/lib/margin";
import { won, pct, num } from "@/lib/format";
import { saveProduct, deleteProduct } from "../actions";

const STATUS_STYLE: Record<string, string> = {
  위험: "bg-red-50 text-red-700 ring-1 ring-red-200",
  주의: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  정상: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
};

export default function ProductsClient({
  products, channels, programs, opts,
}: {
  products: Product[];
  channels: ChannelRates[];
  programs: ChannelProgram[];
  opts: CalcOptions;
}) {
  const [q, setQ] = useState("");
  const [ch, setCh] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<"margin" | "name" | "price">("margin");
  const [editing, setEditing] = useState<Product | null>(null);

  const chMap = useMemo(() => new Map(channels.map((c) => [c.id, c])), [channels]);
  const fallback = channels[0];

  const rows = useMemo(() => {
    return products.map((p) => {
      const c = chMap.get(p.channelId) ?? fallback;
      return { p, c, m: calcMargin(p, c, opts, programs) };
    });
  }, [products, chMap, fallback, opts, programs]);

  const filtered = useMemo(() => {
    let r = rows;
    if (q.trim()) {
      const k = q.trim().toLowerCase();
      r = r.filter(
        (x) =>
          x.p.name.toLowerCase().includes(k) ||
          (x.p.variant ?? "").toLowerCase().includes(k) ||
          (x.p.line ?? "").toLowerCase().includes(k)
      );
    }
    if (ch) r = r.filter((x) => x.p.channelId === ch);
    if (status) r = r.filter((x) => x.m.status === status);
    const s = [...r];
    if (sort === "margin") s.sort((a, b) => a.m.marginRate - b.m.marginRate);
    if (sort === "name") s.sort((a, b) => a.p.name.localeCompare(b.p.name));
    if (sort === "price") s.sort((a, b) => b.p.listPrice - a.p.listPrice);
    return s;
  }, [rows, q, ch, status, sort]);

  const sum = useMemo(() => summarize(filtered.map((x) => ({ p: x.p, m: x.m }))), [filtered]);
  const danger = opts.dangerBelow ?? 0.15;

  return (
    <div className="space-y-4">
      {/* 요약 */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label={`상품 (${filtered.length}건)`} value={num(filtered.length)} />
        <Stat label="평균 마진율" value={pct(sum.marginRate)}
          tone={sum.marginRate < danger ? "bad" : sum.marginRate < 0.3 ? "warn" : "good"} />
        <Stat label="총 이익액" value={won(sum.profitTotal)} />
        <Stat label="평균 손익분기 ROAS" value={Math.round(sum.breakevenRoas * 100) + "%"} />
        <Stat label="위험 + 주의" value={`${sum.dangerCount} + ${sum.warnCount}`}
          tone={sum.dangerCount ? "bad" : "warn"} />
      </div>

      {/* 필터 */}
      <div className="card flex flex-wrap items-center gap-2">
        <input className="inp max-w-xs" placeholder="상품명 검색"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="inp max-w-[10rem]" value={ch} onChange={(e) => setCh(e.target.value)}>
          <option value="">채널 전체</option>
          {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="inp max-w-[8rem]" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">상태 전체</option>
          <option value="위험">위험</option>
          <option value="주의">주의</option>
          <option value="정상">정상</option>
        </select>
        <select className="inp max-w-[10rem]" value={sort} onChange={(e) => setSort(e.target.value as any)}>
          <option value="margin">마진 낮은 순</option>
          <option value="name">상품명 순</option>
          <option value="price">정상가 높은 순</option>
        </select>
        <div className="flex-1" />
        <button className="btn-primary" onClick={() => setEditing(blank(channels[0]?.id ?? ""))}>
          + 상품 추가
        </button>
      </div>

      {/* 표 */}
      <div className="card overflow-x-auto p-0">
        <table className="w-full border-collapse">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="th">상품명</th>
              <th className="th">구분</th>
              <th className="th text-right">정상가</th>
              <th className="th text-right">총 할인</th>
              <th className="th text-right">최종가(VAT제외)</th>
              <th className="th text-right">원가</th>
              <th className="th text-right">수수료</th>
              <th className="th text-right">이익액</th>
              <th className="th text-right">마진율</th>
              <th className="th text-right">손익분기 ROAS</th>
              <th className="th">상태</th>
              <th className="th"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(({ p, c, m }) => (
              <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="td font-medium">{p.name}</td>
                <td className="td text-slate-500">{c?.name ?? p.variant ?? "-"}</td>
                <td className="td text-right">{num(p.listPrice)}</td>
                <td className="td text-right text-slate-500">{pct(m.totalDiscountRate)}</td>
                <td className="td text-right">{num(m.netPrice)}</td>
                <td className="td text-right text-slate-500">{num(p.cost)}</td>
                <td className="td text-right text-slate-500">{num(m.fee)}</td>
                <td className={`td text-right ${m.profit < 0 ? "text-red-600" : ""}`}>{num(m.profit)}</td>
                <td className={`td text-right font-semibold ${
                  m.marginRate < danger ? "text-red-600" : m.marginRate < 0.3 ? "text-amber-700" : "text-emerald-700"
                }`}>{pct(m.marginRate)}</td>
                <td className="td text-right text-slate-500">
                  {m.breakevenRoas > 0 ? Math.round(m.breakevenRoas * 100) + "%" : "-"}
                </td>
                <td className="td">
                  <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[m.status]}`}>
                    {m.status}
                  </span>
                </td>
                <td className="td">
                  <button className="text-xs text-slate-500 underline hover:text-slate-900"
                    onClick={() => setEditing(p)}>수정</button>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr><td className="td py-8 text-center text-slate-400" colSpan={12}>해당하는 상품이 없습니다.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <EditModal
          product={editing}
          channels={channels}
          programs={programs}
          opts={opts}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function blank(channelId: string): Product {
  return {
    id: "", name: "", brand: "팩세이프", line: "", variant: "", colors: 1,
    channelId, listPrice: 0, discountRate: 0, salePriceOverride: null,
    itemCouponType: "", itemCouponValue: 0, cartCouponType: "", cartCouponValue: 0,
    cost: 0, shippingCost: 0, reviewPoint: 0, etcCost: 0,
    targetMargin: null, note: "", active: true,
  };
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "warn" | "bad" }) {
  const c = tone === "bad" ? "text-red-600" : tone === "warn" ? "text-amber-700"
    : tone === "good" ? "text-emerald-700" : "text-slate-900";
  return (
    <div className="card">
      <div className="label">{label}</div>
      <div className={`stat ${c}`}>{value}</div>
    </div>
  );
}

/** 입력하는 동안 마진이 바로 다시 계산됩니다 */
function EditModal({
  product, channels, programs, opts, onClose,
}: {
  product: Product; channels: ChannelRates[]; programs: ChannelProgram[];
  opts: CalcOptions; onClose: () => void;
}) {
  const [f, setF] = useState<Product>({ ...product });
  const ch = channels.find((c) => c.id === f.channelId) ?? channels[0];
  const m = ch ? calcMargin(f, ch, opts, programs) : null;
  const danger = opts.dangerBelow ?? 0.15;
  const set = (k: keyof Product) => (v: any) => setF((s) => ({ ...s, [k]: v }));

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div className="mt-8 w-full max-w-3xl rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">{product.id ? "상품 수정" : "상품 추가"}</h2>
          <button className="text-sm text-slate-400 hover:text-slate-700" onClick={onClose}>닫기</button>
        </div>

        <form action={async (fd) => { await saveProduct(fd); onClose(); }} className="space-y-4">
          <input type="hidden" name="id" value={f.id} />

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="상품명" span2>
              <input className="inp" name="name" value={f.name}
                onChange={(e) => set("name")(e.target.value)} required />
            </Field>
            <Field label="라인 (NEO · EXP …)">
              <input className="inp" name="line" value={f.line ?? ""}
                onChange={(e) => set("line")(e.target.value)} />
            </Field>
            <Field label="채널">
              <select className="inp" name="channel_id" value={f.channelId}
                onChange={(e) => set("channelId")(e.target.value)}>
                {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>

            <Field label="정상가 (VAT 포함)">
              <input className="inp" name="list_price" value={f.listPrice}
                onChange={(e) => set("listPrice")(Number(e.target.value) || 0)} />
            </Field>
            <Field label="할인율 (%)">
              <input className="inp" name="discount_rate" value={+(f.discountRate * 100).toFixed(2)}
                onChange={(e) => set("discountRate")((Number(e.target.value) || 0) / 100)} />
            </Field>
            <Field label="판매가 직접 입력">
              <input className="inp" name="sale_price_override" placeholder="비우면 할인율로 계산"
                value={f.salePriceOverride ?? ""}
                onChange={(e) => set("salePriceOverride")(e.target.value === "" ? null : Number(e.target.value))} />
            </Field>
            <Field label="컬러수">
              <input className="inp" name="colors" value={f.colors ?? 1}
                onChange={(e) => set("colors")(Number(e.target.value) || 1)} />
            </Field>

            <Field label="상품쿠폰 방식">
              <select className="inp" name="item_coupon_type" value={f.itemCouponType}
                onChange={(e) => set("itemCouponType")(e.target.value)}>
                <option value="">없음</option><option value="%">%</option><option value="원">원</option>
              </select>
            </Field>
            <Field label={`상품쿠폰 값 ${f.itemCouponType === "%" ? "(%)" : "(원)"}`}>
              <input className="inp" name="item_coupon_value"
                value={f.itemCouponType === "%" ? +(f.itemCouponValue * 100).toFixed(2) : f.itemCouponValue}
                onChange={(e) => {
                  const v = Number(e.target.value) || 0;
                  set("itemCouponValue")(f.itemCouponType === "%" ? v / 100 : v);
                }} />
            </Field>
            <Field label="장바구니쿠폰 방식">
              <select className="inp" name="cart_coupon_type" value={f.cartCouponType}
                onChange={(e) => set("cartCouponType")(e.target.value)}>
                <option value="">없음</option><option value="%">%</option><option value="원">원</option>
              </select>
            </Field>
            <Field label={`장바구니쿠폰 값 ${f.cartCouponType === "%" ? "(%)" : "(원)"}`}>
              <input className="inp" name="cart_coupon_value"
                value={f.cartCouponType === "%" ? +(f.cartCouponValue * 100).toFixed(2) : f.cartCouponValue}
                onChange={(e) => {
                  const v = Number(e.target.value) || 0;
                  set("cartCouponValue")(f.cartCouponType === "%" ? v / 100 : v);
                }} />
            </Field>

            <Field label="원가 (VAT 제외)">
              <input className="inp" name="cost" value={f.cost}
                onChange={(e) => set("cost")(Number(e.target.value) || 0)} />
            </Field>
            <Field label="택배비 (VAT 제외)">
              <input className="inp" name="shipping_cost" value={f.shippingCost}
                onChange={(e) => set("shippingCost")(Number(e.target.value) || 0)} />
            </Field>
            <Field label="리뷰 적립">
              <input className="inp" name="review_point" value={f.reviewPoint}
                onChange={(e) => set("reviewPoint")(Number(e.target.value) || 0)} />
            </Field>
            <Field label="기타비용">
              <input className="inp" name="etc_cost" value={f.etcCost}
                onChange={(e) => set("etcCost")(Number(e.target.value) || 0)} />
            </Field>

            <Field label="목표 마진율 (%)">
              <input className="inp" name="target_margin" placeholder="비우면 기본값"
                value={f.targetMargin == null ? "" : +(f.targetMargin * 100).toFixed(2)}
                onChange={(e) => set("targetMargin")(e.target.value === "" ? null : Number(e.target.value) / 100)} />
            </Field>
            <Field label="구분 (외부몰 · 도착보장)">
              <input className="inp" name="variant" value={f.variant ?? ""}
                onChange={(e) => set("variant")(e.target.value)} />
            </Field>
            <Field label="비고" span2>
              <input className="inp" name="note" value={f.note ?? ""}
                onChange={(e) => set("note")(e.target.value)} />
            </Field>
            <input type="hidden" name="brand" value={f.brand ?? ""} />
            <input type="hidden" name="active" value={f.active === false ? "off" : "on"} />
          </div>

          {/* 실시간 결과 */}
          {m && (
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                <KV k="판매가" v={won(m.salePrice)} />
                <KV k="쿠폰 적용가" v={won(m.cartApplied)} />
                <KV k="총 할인율" v={pct(m.totalDiscountRate)} />
                <KV k="최종가(VAT제외)" v={won(m.netPrice)} />
                <KV k="수수료" v={won(m.fee)} />
                <KV k="광고비" v={won(m.adCost)} />
                <KV k="총비용" v={won(m.totalCost)} />
                <KV k="이익액" v={won(m.profit)} />
                <KV k="마진율" v={pct(m.marginRate)}
                  tone={m.marginRate < danger ? "bad" : m.marginRate < 0.3 ? "warn" : "good"} />
                <KV k="손익분기 ROAS" v={Math.round(m.breakevenRoas * 100) + "%"} />
                <KV k="목표가(VAT포함)" v={won(m.targetPrice)} />
                <KV k="상태" v={m.status}
                  tone={m.status === "위험" ? "bad" : m.status === "주의" ? "warn" : "good"} />
              </div>
              {m.marginRate < danger && (
                <p className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
                  ⚠️ 마진 {pct(m.marginRate)} — 하한선 {pct(danger, 0)} 미만입니다.
                  슈퍼적립 · 슈퍼특가는 진행하지 마세요.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button className="btn-primary" type="submit">저장</button>
            <button className="btn" type="button" onClick={onClose}>취소</button>
            <div className="flex-1" />
            {f.id && (
              <button className="text-sm text-red-600 underline" type="button"
                onClick={async () => {
                  if (!confirm(`「${f.name}」을 삭제할까요? 되돌릴 수 없습니다.`)) return;
                  const fd = new FormData(); fd.set("id", f.id);
                  await deleteProduct(fd); onClose();
                }}>삭제</button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children, span2 }: { label: string; children: React.ReactNode; span2?: boolean }) {
  return (
    <div className={span2 ? "col-span-2" : ""}>
      <div className="label mb-1">{label}</div>
      {children}
    </div>
  );
}

function KV({ k, v, tone }: { k: string; v: string; tone?: "good" | "warn" | "bad" }) {
  const c = tone === "bad" ? "text-red-600" : tone === "warn" ? "text-amber-700"
    : tone === "good" ? "text-emerald-700" : "text-slate-900";
  return (
    <div>
      <div className="label">{k}</div>
      <div className={`font-medium tabular-nums ${c}`}>{v}</div>
    </div>
  );
}
