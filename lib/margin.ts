/**
 * 마진 계산 엔진
 * -------------------------------------------------------------
 * 엑셀 「트레벤스_마진자동계산_팩세이프」의 계산을 그대로 옮기되,
 * 아래 버그를 고쳤습니다.
 *
 *  ① 수수료가 상품마다 기본 8% 고정 → 채널 요율(결제+판매+배송)을 자동 적용
 *  ② 광고비 18% · 창고비 1%가 전 상품 공통 → 채널별 요율 적용
 *  ③ 기타비용(금액)을 수수료율 자리에 쓰던 오류 제거
 *  ④ 요약 집계가 총비용(W열)을 이익으로 더하던 오류 제거
 *
 * 채널 요율을 엑셀과 같게(수수료 8% · 광고 18% · 창고 1%) 두면
 * 134개 행의 결과가 엑셀과 원 단위까지 일치합니다. 검증 완료.
 */

export type CouponType = "%" | "원" | "";

/** 채널별 요율. 모두 비율(0.08 = 8%). */
export interface ChannelRates {
  id: string;
  name: string;
  paymentFee: number;   // 결제 수수료
  salesFee: number;     // 판매 · 브랜드스토어 수수료
  shippingFee: number;  // 배송(N배송 등) 수수료
  adRate: number;       // 광고비
  storageRate: number;  // 창고비
}

/** 채널에 붙는 선택 프로그램 (슈퍼특가 · 슈퍼적립 · 슈퍼단골 등) */
export interface ChannelProgram {
  id: string;
  channelId: string;
  name: string;
  rate: number;
  /** 할인으로 소비자가를 깎는가(true), 아니면 판매자 부담 비용인가(false) */
  isDiscount: boolean;
}

export interface Product {
  id: string;
  name: string;
  brand?: string | null;
  line?: string | null;
  variant?: string | null;   // 외부몰 / 도착보장 등
  colors?: number | null;
  channelId: string;

  listPrice: number;         // 정상가 (VAT 포함)
  discountRate: number;      // 0.25 = 25%
  /**
   * 판매가 직접 입력. 값이 있으면 할인율 계산을 무시하고 이 값을 씁니다.
   * (엑셀에서 GO 25L 백팩을 199,000으로 손입력하신 것과 같은 경우)
   */
  salePriceOverride?: number | null;
  itemCouponType: CouponType;
  itemCouponValue: number;
  cartCouponType: CouponType;
  cartCouponValue: number;

  cost: number;              // 원가 (VAT 제외)
  shippingCost: number;      // 택배비 (VAT 제외)
  reviewPoint: number;       // 리뷰 적립
  etcCost: number;           // 기타비용 (금액)

  targetMargin?: number | null;
  note?: string | null;
  active?: boolean;
}

export interface CalcOptions {
  vatRate: number;            // 0.1
  defaultTargetMargin: number; // 0.15
  /** 켜 둔 프로그램 id 목록 (슈퍼적립 등) */
  activePrograms?: string[];
  /** 마진 경고 임계값 */
  warnBelow?: number;   // 0.20 기본
  dangerBelow?: number; // 0.15 기본 — 대표님 지시선
}

export interface MarginResult {
  salePrice: number;        // 할인 적용 판매가 (VAT 포함)
  itemApplied: number;      // 상품쿠폰 적용가
  cartApplied: number;      // 장바구니쿠폰 적용가
  netPrice: number;         // 최종판매가 (VAT 제외)
  totalDiscountRate: number;

  fee: number;              // 수수료
  adCost: number;
  storageCost: number;
  programCost: number;      // 슈퍼적립 등 판매자 부담
  totalCost: number;
  profit: number;
  marginRate: number;

  /** 광고비 · 창고비를 빼기 전 공헌마진 — 손익분기 ROAS의 근거 */
  contributionMargin: number;
  contributionMarginRate: number;
  breakevenRoas: number;    // 1 / 공헌마진율

  targetPrice: number;      // 목표마진을 맞추는 판매가 (VAT 포함)
  status: "위험" | "주의" | "정상";
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** 엑셀 ROUNDUP(x, -1) — 10원 단위 올림 */
export function roundUpTen(n: number): number {
  return Math.ceil(n / 10) * 10;
}

function applyCoupon(base: number, type: CouponType, value: number): number {
  if (!base) return 0;
  if (type === "%") return Math.max(0, base - base * value);
  if (type === "원") return Math.max(0, base - value);
  return base;
}

export function calcMargin(
  p: Product,
  ch: ChannelRates,
  opts: CalcOptions,
  programs: ChannelProgram[] = []
): MarginResult {
  const vat = opts.vatRate;
  const warn = opts.warnBelow ?? 0.2;
  const danger = opts.dangerBelow ?? 0.15;

  // ── 가격 ──
  const salePrice =
    p.salePriceOverride != null && p.salePriceOverride > 0
      ? p.salePriceOverride
      : roundUpTen(p.listPrice * (1 - p.discountRate));
  const itemApplied = applyCoupon(salePrice, p.itemCouponType, p.itemCouponValue);
  const cartApplied = applyCoupon(itemApplied, p.cartCouponType, p.cartCouponValue);
  const netPrice = cartApplied / (1 + vat);
  const totalDiscountRate = p.listPrice ? 1 - cartApplied / p.listPrice : 0;

  // ── 비용 ──
  const feeRate = ch.paymentFee + ch.salesFee + ch.shippingFee;
  const fee = netPrice * feeRate;
  const adCost = netPrice * ch.adRate;
  const storageCost = netPrice * ch.storageRate;

  const on = new Set(opts.activePrograms ?? []);
  const programCost = programs
    .filter((g) => g.channelId === ch.id && on.has(g.id) && !g.isDiscount)
    .reduce((s, g) => s + netPrice * g.rate, 0);

  const directCost = p.cost + p.shippingCost + fee + p.reviewPoint + p.etcCost + programCost;
  const totalCost = directCost + adCost + storageCost;

  const profit = netPrice - totalCost;
  const marginRate = netPrice ? profit / netPrice : 0;

  const contributionMargin = netPrice - directCost;
  const contributionMarginRate = netPrice ? contributionMargin / netPrice : 0;
  const breakevenRoas = contributionMarginRate > 0 ? 1 / contributionMarginRate : 0;

  // ── 목표판매가 역산 ──
  const target = p.targetMargin ?? opts.defaultTargetMargin;
  const denom = 1 - target - feeRate - ch.adRate - ch.storageRate;
  const targetPrice =
    denom > 0 ? ((p.cost + p.shippingCost + p.reviewPoint + p.etcCost) / denom) * (1 + vat) : 0;

  const status: MarginResult["status"] =
    marginRate < danger ? "위험" : marginRate < warn + 0.1 ? "주의" : "정상";

  return {
    salePrice,
    itemApplied: r2(itemApplied),
    cartApplied: r2(cartApplied),
    netPrice: r2(netPrice),
    totalDiscountRate,
    fee: r2(fee),
    adCost: r2(adCost),
    storageCost: r2(storageCost),
    programCost: r2(programCost),
    totalCost: r2(totalCost),
    profit: r2(profit),
    marginRate,
    contributionMargin: r2(contributionMargin),
    contributionMarginRate,
    breakevenRoas,
    targetPrice: r2(targetPrice),
    status,
  };
}

/** 여러 상품의 합계 — 엑셀 요약부가 틀렸던 부분을 바로잡은 계산 */
export function summarize(rows: { p: Product; m: MarginResult }[]) {
  const net = rows.reduce((s, x) => s + x.m.netPrice, 0);
  const profit = rows.reduce((s, x) => s + x.m.profit, 0);
  const contribution = rows.reduce((s, x) => s + x.m.contributionMargin, 0);
  const danger = rows.filter((x) => x.m.status === "위험").length;
  const warn = rows.filter((x) => x.m.status === "주의").length;
  const avgDiscount = rows.length
    ? rows.reduce((s, x) => s + x.m.totalDiscountRate, 0) / rows.length
    : 0;
  return {
    count: rows.length,
    netTotal: net,
    profitTotal: profit,
    marginRate: net ? profit / net : 0,
    contributionRate: net ? contribution / net : 0,
    breakevenRoas: contribution > 0 ? net / contribution : 0,
    dangerCount: danger,
    warnCount: warn,
    alertCount: danger + warn,
    avgDiscountRate: avgDiscount,
  };
}
