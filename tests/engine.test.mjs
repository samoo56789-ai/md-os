import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// margin.ts 와 동일한 로직 (테스트용 JS 포팅)
const roundUpTen = (n) => Math.ceil(n / 10) * 10;
const applyCoupon = (b, t, v) => {
  if (!b) return 0;
  if (t === "%") return Math.max(0, b - b * v);
  if (t === "원") return Math.max(0, b - v);
  return b;
};
function calc(p, ch, vat = 0.1) {
  const salePrice =
    p.sale_price_override != null && p.sale_price_override > 0
      ? p.sale_price_override
      : roundUpTen(p.list_price * (1 - p.discount_rate));
  const itemApplied = applyCoupon(salePrice, p.item_coupon_type, p.item_coupon_value);
  const cartApplied = applyCoupon(itemApplied, p.cart_coupon_type, p.cart_coupon_value);
  const net = cartApplied / (1 + vat);
  const feeRate = ch.paymentFee + ch.salesFee + ch.shippingFee;
  const fee = net * feeRate, ad = net * ch.adRate, st = net * ch.storageRate;
  const direct = p.cost + p.shipping_cost + fee + p.review_point + p.etc_cost;
  const total = direct + ad + st;
  const profit = net - total;
  return {
    salePrice, itemApplied, cartApplied, net, fee, ad, st, total, profit,
    margin: net ? profit / net : 0,
    contribution: net ? (net - direct) / net : 0,
  };
}

const raw = JSON.parse(fs.readFileSync(new URL("../seed_raw.json", import.meta.url)));
const EXCEL_CH = { paymentFee: 0.08, salesFee: 0, shippingFee: 0, adRate: 0.18, storageRate: 0.01 };
// 94행은 엑셀 N열 수식에 *1.1 오타가 있어 VAT 가 안 빠집니다. 엑셀이 틀린 행.
const SKIP = new Set([94]);

test("134개 행이 엑셀과 원 단위까지 일치한다", () => {
  let checked = 0;
  for (const p of raw) {
    if (SKIP.has(p.row)) continue;
    const m = calc(p, EXCEL_CH);
    const pairs = [
      ["판매가", m.salePrice, p.xl_sale_price],
      ["상품쿠폰적용가", m.itemApplied, p.xl_item_applied],
      ["장바구니적용가", m.cartApplied, p.xl_cart_applied],
      ["최종판매가", m.net, p.xl_net],
      ["수수료", m.fee, p.xl_fee],
      ["광고비", m.ad, p.xl_ad],
      ["창고비", m.st, p.xl_storage],
      ["총비용", m.total, p.xl_total_cost],
      ["이익액", m.profit, p.xl_profit],
      ["마진율", m.margin, p.xl_margin],
    ];
    for (const [label, mine, xl] of pairs) {
      if (xl == null) continue;
      assert.ok(Math.abs(mine - xl) < 0.01, `${p.row}행 ${p.name} ${label}: ${mine} ≠ ${xl}`);
      checked++;
    }
  }
  assert.ok(checked > 1300, `검증 항목이 너무 적습니다 (${checked})`);
});

test("판매가 직접 입력이 할인율보다 우선한다", () => {
  const p = { list_price: 250000, discount_rate: 0.2, sale_price_override: 199000,
    item_coupon_type: "", item_coupon_value: 0, cart_coupon_type: "", cart_coupon_value: 0,
    cost: 0, shipping_cost: 0, review_point: 0, etc_cost: 0 };
  assert.equal(calc(p, EXCEL_CH).salePrice, 199000);
  p.sale_price_override = null;
  assert.equal(calc(p, EXCEL_CH).salePrice, 200000);
});

test("손익분기 ROAS 는 광고비·창고비를 빼기 전 공헌마진의 역수다", () => {
  const p = { list_price: 110000, discount_rate: 0, sale_price_override: null,
    item_coupon_type: "", item_coupon_value: 0, cart_coupon_type: "", cart_coupon_value: 0,
    cost: 40000, shipping_cost: 3000, review_point: 0, etc_cost: 0 };
  const m = calc(p, EXCEL_CH);
  assert.equal(Math.round(m.net), 100000);
  // 직접비 = 40000 + 3000 + 8000(수수료 8%) = 51000 → 공헌마진 49%
  assert.ok(Math.abs(m.contribution - 0.49) < 1e-9);
  assert.ok(Math.abs(1 / m.contribution - 2.0408163265306123) < 1e-9);
});

test("쿠폰은 상품 → 장바구니 순서로 중첩 적용된다", () => {
  const p = { list_price: 100000, discount_rate: 0, sale_price_override: null,
    item_coupon_type: "%", item_coupon_value: 0.1,
    cart_coupon_type: "원", cart_coupon_value: 5000,
    cost: 0, shipping_cost: 0, review_point: 0, etc_cost: 0 };
  const m = calc(p, EXCEL_CH);
  assert.equal(m.itemApplied, 90000);
  assert.equal(m.cartApplied, 85000);
});
