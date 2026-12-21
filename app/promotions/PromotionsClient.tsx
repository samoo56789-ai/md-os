"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createPromotion,
  deleteItem,
  deletePromotion,
  replaceItems,
  type PastedRow,
} from "./actions";

export interface ViewPromotion {
  id: string;
  name: string;
  channel: string;
  startDate: string;
  endDate: string;
  benefit: string | null;
}

export interface ViewItem {
  id: string;
  productNo: string | null;
  name: string;
  linked: boolean;
  stock: number | null;
  listPrice: number | null;
  instantPrice: number | null;
  bestPrice: number | null;
  couponRate: number | null;
  instantDiscountRate: number | null;
  bestDiscountRate: number | null;
  instantMargin: number | null;
  bestMargin: number | null;
  bestProfit: number | null;
  breakevenRoas: number | null;
  alert: boolean;
}

const won = (n: number | null | undefined) =>
  n == null ? "–" : Math.round(n).toLocaleString("ko-KR");
const pct = (n: number | null | undefined, d = 1) =>
  n == null ? "–" : (n * 100).toFixed(d) + "%";

/** 엑셀에서 복사한 줄을 해석합니다. 상품번호와 금액만 있으면 됩니다. */
export function parsePasted(text: string): PastedRow[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const cells = line
        .split(/\t|\s{2,}/)
        .map((c) => c.trim())
        .filter(Boolean);
      let productNo = "";
      const nums: number[] = [];
      const pcts: number[] = [];
      for (const c of cells) {
        const bare = c.replace(/[,₩\s]/g, "");
        if (!productNo && /^\d{8,13}$/.test(bare)) {
          productNo = bare;
          continue;
        }
        if (/%$/.test(c)) {
          const v = parseFloat(c);
          if (!Number.isNaN(v)) pcts.push(v / 100);
          continue;
        }
        const n = Number(bare);
        if (bare !== "" && !Number.isNaN(n) && n >= 1000) nums.push(n);
      }
      return {
        productNo,
        listPrice: nums[0] ?? null,
        instantPrice: nums[1] ?? null,
        bestPrice: nums[2] ?? null,
        couponRate: pcts.length ? pcts[pcts.length - 1] : null,
      };
    })
    .filter((r) => r.productNo);
}

export default function PromotionsClient({
  promotions,
  selectedId,
  items,
  dangerBelow,
  naverCount,
  linkedCount,
}: {
  promotions: ViewPromotion[];
  selectedId: string | null;
  items: ViewItem[];
  dangerBelow: number;
  naverCount: number;
  linkedCount: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const current = promotions.find((p) => p.id === selectedId) ?? null;

  const [newOpen, setNewOpen] = useState(promotions.length === 0);
  const [form, setForm] = useState({
    name: "",
    channel: "네이버",
    startDate: "",
    endDate: "",
    benefit: "",
  });

  const [paste, setPaste] = useState("");
  const preview = useMemo(() => (paste.trim() ? parsePasted(paste) : []), [paste]);

  const summary = useMemo(() => {
    const withMargin = items.filter((i) => i.bestMargin != null);
    const alerts = items.filter((i) => i.alert).length;
    const unlinked = items.filter((i) => !i.linked).length;
    const avg = withMargin.length
      ? withMargin.reduce((s, i) => s + (i.bestMargin ?? 0), 0) / withMargin.length
      : null;
    return { count: items.length, alerts, unlinked, avg };
  }, [items]);

  function run(fn: () => Promise<unknown>) {
    setErr(null);
    start(async () => {
      try {
        await fn();
        router.refresh();
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    });
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">기획전</h1>
          <p className="text-xs text-slate-500">
            상품번호를 넣으면 원가표와 연결해 마진을 계산합니다. 네이버 상품 {naverCount}개 중{" "}
            {linkedCount}개 연결됨.
          </p>
        </div>
        <button className="btn" onClick={() => setNewOpen((v) => !v)}>
          {newOpen ? "닫기" : "새 기획전"}
        </button>
      </div>

      {err && (
        <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </div>
      )}

      {newOpen && (
        <div className="card space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <div className="sm:col-span-2">
              <div className="label mb-1">기획전명</div>
              <input
                className="inp"
                placeholder="네이버) 설+세일"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <div className="label mb-1">채널</div>
              <input
                className="inp"
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value })}
              />
            </div>
            <div>
              <div className="label mb-1">시작일</div>
              <input
                className="inp"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div>
              <div className="label mb-1">종료일</div>
              <input
                className="inp"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <div className="label mb-1">참여 혜택</div>
            <input
              className="inp"
              placeholder="상품할인 11% or 6% 쿠폰"
              value={form.benefit}
              onChange={(e) => setForm({ ...form, benefit: e.target.value })}
            />
          </div>
          <button
            className="btn-primary"
            disabled={pending || !form.name || !form.startDate || !form.endDate}
            onClick={() =>
              run(async () => {
                const id = await createPromotion(form);
                setForm({ name: "", channel: "네이버", startDate: "", endDate: "", benefit: "" });
                setNewOpen(false);
                router.push(`/promotions?id=${id}`);
              })
            }
          >
            {pending ? "저장 중…" : "만들기"}
          </button>
        </div>
      )}

      {promotions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {promotions.map((p) => (
            <button
              key={p.id}
              onClick={() => router.push(`/promotions?id=${p.id}`)}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                p.id === selectedId
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {p.name}
              <span className="ml-2 text-[11px] opacity-70">
                {p.startDate.slice(5)}~{p.endDate.slice(5)}
              </span>
            </button>
          ))}
        </div>
      )}

      {current && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card">
              <div className="label">참여 상품</div>
              <div className="stat">{summary.count}</div>
            </div>
            <div className="card">
              <div className="label">평균 마진율 (최대혜택가)</div>
              <div className="stat">{pct(summary.avg)}</div>
            </div>
            <div className={`card ${summary.alerts ? "border-red-300 bg-red-50" : ""}`}>
              <div className="label">{pct(dangerBelow, 0)} 미만</div>
              <div className={`stat ${summary.alerts ? "text-red-700" : ""}`}>
                {summary.alerts}
              </div>
            </div>
            <div className={`card ${summary.unlinked ? "border-amber-300 bg-amber-50" : ""}`}>
              <div className="label">원가 미연결</div>
              <div className={`stat ${summary.unlinked ? "text-amber-700" : ""}`}>
                {summary.unlinked}
              </div>
            </div>
          </div>

          {summary.alerts > 0 && (
            <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              최대 혜택가 기준 마진이 {pct(dangerBelow, 0)} 미만인 상품이 {summary.alerts}건
              있습니다. 진행 전 재검토가 필요합니다.
            </div>
          )}

          <div className="card space-y-2">
            <div className="label">참여 상품 붙여넣기</div>
            <p className="text-xs text-slate-500">
              엑셀에서 행을 복사해 그대로 붙여넣으세요. 상품번호와 금액만 읽습니다. 저장하면 기존
              목록을 덮어씁니다.
            </p>
            <textarea
              className="inp h-28 font-mono text-xs"
              placeholder={"13647231740\t팩세이프 CX 쁘띠백팩\t239,000\t191,200\t20%\t170,170\t29%\t11%"}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            {preview.length > 0 && (
              <div className="text-xs text-slate-600">
                {preview.length}행 인식 — 첫 행: {preview[0].productNo} / 정가{" "}
                {won(preview[0].listPrice)} / 즉시 {won(preview[0].instantPrice)} / 최대혜택{" "}
                {won(preview[0].bestPrice)} / 쿠폰 {pct(preview[0].couponRate, 0)}
              </div>
            )}
            <div className="flex gap-2">
              <button
                className="btn-primary"
                disabled={pending || preview.length === 0}
                onClick={() =>
                  run(async () => {
                    await replaceItems(current.id, preview);
                    setPaste("");
                  })
                }
              >
                {pending ? "저장 중…" : `${preview.length}행 저장`}
              </button>
              <button className="btn" onClick={() => setPaste("")} disabled={!paste}>
                지우기
              </button>
            </div>
          </div>

          <div className="card overflow-x-auto p-0">
            <table className="w-full border-collapse">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="th">상품번호</th>
                  <th className="th">상품명</th>
                  <th className="th text-right">재고</th>
                  <th className="th text-right">정가</th>
                  <th className="th text-right">즉시할인가</th>
                  <th className="th text-right">할인율</th>
                  <th className="th text-right">마진율</th>
                  <th className="th text-right">최대혜택가</th>
                  <th className="th text-right">할인율</th>
                  <th className="th text-right">마진율</th>
                  <th className="th text-right">손익분기 ROAS</th>
                  <th className="th"> </th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr>
                    <td className="td text-slate-400" colSpan={12}>
                      위에 표를 붙여넣어 참여 상품을 등록하세요.
                    </td>
                  </tr>
                )}
                {items.map((i) => (
                  <tr
                    key={i.id}
                    className={`border-b border-slate-100 ${i.alert ? "bg-red-50" : ""}`}
                  >
                    <td className="td text-slate-500">{i.productNo ?? "–"}</td>
                    <td className="td max-w-[320px] truncate whitespace-normal" title={i.name}>
                      {i.name}
                      {!i.linked && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                          원가 미연결
                        </span>
                      )}
                    </td>
                    <td className="td text-right">{i.stock ?? "–"}</td>
                    <td className="td text-right">{won(i.listPrice)}</td>
                    <td className="td text-right">{won(i.instantPrice)}</td>
                    <td className="td text-right text-slate-500">
                      {pct(i.instantDiscountRate, 0)}
                    </td>
                    <td className="td text-right">{pct(i.instantMargin)}</td>
                    <td className="td text-right font-medium">{won(i.bestPrice)}</td>
                    <td className="td text-right text-slate-500">{pct(i.bestDiscountRate, 0)}</td>
                    <td
                      className={`td text-right font-semibold ${
                        i.alert ? "text-red-700" : "text-slate-900"
                      }`}
                    >
                      {pct(i.bestMargin)}
                      {i.alert && " ⚠"}
                    </td>
                    <td className="td text-right text-slate-500">
                      {i.breakevenRoas ? Math.round(i.breakevenRoas * 100) + "%" : "–"}
                    </td>
                    <td className="td">
                      <button
                        className="text-xs text-slate-400 hover:text-red-600"
                        disabled={pending}
                        onClick={() => run(() => deleteItem(i.id))}
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-xs text-slate-500">
              {current.benefit ? `혜택: ${current.benefit}` : "혜택 미입력"} · {current.startDate} ~{" "}
              {current.endDate}
            </div>
            <button
              className="text-xs text-slate-400 hover:text-red-600"
              disabled={pending}
              onClick={() => {
                if (
                  !confirm(`"${current.name}" 기획전을 삭제할까요? 참여 상품도 함께 지워집니다.`)
                )
                  return;
                run(async () => {
                  await deletePromotion(current.id);
                  router.push("/promotions");
                });
              }}
            >
              이 기획전 삭제
            </button>
          </div>
        </>
      )}
    </div>
  );
}
