"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { parsePaste } from "@/lib/ads";

const toNum = (v: FormDataEntryValue | null, d = 0) => {
  const s = String(v ?? "").replace(/[,\s₩원%]/g, "");
  if (s === "") return d;
  const n = Number(s);
  return isFinite(n) ? n : d;
};
/** 화면에서는 % 로 입력받고 DB 에는 비율로 저장합니다 (25 → 0.25) */
const toRate = (v: FormDataEntryValue | null, d = 0) => {
  const n = toNum(v, NaN as unknown as number);
  return isFinite(n) ? n / 100 : d;
};
const str = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s === "" ? null : s;
};

function productPayload(f: FormData) {
  const override = String(f.get("sale_price_override") ?? "").trim();
  return {
    name: String(f.get("name") ?? "").trim(),
    brand: str(f.get("brand")),
    line: str(f.get("line")),
    variant: str(f.get("variant")),
    colors: Math.max(1, Math.round(toNum(f.get("colors"), 1))),
    channel_id: str(f.get("channel_id")),
    list_price: toNum(f.get("list_price")),
    discount_rate: toRate(f.get("discount_rate")),
    sale_price_override: override === "" ? null : toNum(f.get("sale_price_override")),
    item_coupon_type: String(f.get("item_coupon_type") ?? ""),
    // 쿠폰은 방식이 % 면 비율로, 원이면 금액으로 저장합니다
    item_coupon_value:
      String(f.get("item_coupon_type")) === "%"
        ? toRate(f.get("item_coupon_value"))
        : toNum(f.get("item_coupon_value")),
    cart_coupon_type: String(f.get("cart_coupon_type") ?? ""),
    cart_coupon_value:
      String(f.get("cart_coupon_type")) === "%"
        ? toRate(f.get("cart_coupon_value"))
        : toNum(f.get("cart_coupon_value")),
    cost: toNum(f.get("cost")),
    shipping_cost: toNum(f.get("shipping_cost")),
    review_point: toNum(f.get("review_point")),
    etc_cost: toNum(f.get("etc_cost")),
    target_margin:
      String(f.get("target_margin") ?? "").trim() === ""
        ? null
        : toRate(f.get("target_margin")),
    note: str(f.get("note")),
    active: f.get("active") !== "off",
  };
}

export async function saveProduct(f: FormData) {
  const id = str(f.get("id"));
  const payload = productPayload(f);
  if (!payload.name) throw new Error("상품명을 입력하세요.");

  const sb = db();
  if (id) {
    // 원가가 바뀌면 이력을 남깁니다
    const { data: before } = await sb
      .from("products").select("cost,list_price,name").eq("id", id).single();
    const { error } = await sb.from("products").update(payload).eq("id", id);
    if (error) throw error;
    if (before) {
      const diffs: { field: string; o: unknown; n: unknown }[] = [];
      if (Number(before.cost) !== payload.cost)
        diffs.push({ field: "원가", o: before.cost, n: payload.cost });
      if (Number(before.list_price) !== payload.list_price)
        diffs.push({ field: "정상가", o: before.list_price, n: payload.list_price });
      if (diffs.length) {
        await sb.from("product_history").insert(
          diffs.map((d) => ({
            product_id: id, name: payload.name, field: d.field,
            old_value: String(d.o), new_value: String(d.n),
          }))
        );
      }
    }
  } else {
    const { error } = await sb.from("products").insert(payload);
    if (error) throw error;
  }
  revalidatePath("/products");
  revalidatePath("/simulator");
  revalidatePath("/");
}

export async function deleteProduct(f: FormData) {
  const id = str(f.get("id"));
  if (!id) return;
  const { error } = await db().from("products").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/products");
  revalidatePath("/");
}

export async function saveChannel(f: FormData) {
  const id = str(f.get("id"));
  const payload = {
    name: String(f.get("name") ?? "").trim(),
    payment_fee: toRate(f.get("payment_fee")),
    sales_fee: toRate(f.get("sales_fee")),
    shipping_fee: toRate(f.get("shipping_fee")),
    ad_rate: toRate(f.get("ad_rate")),
    storage_rate: toRate(f.get("storage_rate")),
  };
  if (!payload.name) throw new Error("채널명을 입력하세요.");
  const sb = db();
  const { error } = id
    ? await sb.from("channels").update(payload).eq("id", id)
    : await sb.from("channels").insert(payload);
  if (error) throw error;
  revalidatePath("/settings");
  revalidatePath("/products");
  revalidatePath("/");
}

export async function saveSettings(f: FormData) {
  const rows = [
    { key: "vat_rate", value: toRate(f.get("vat_rate"), 0.1) },
    { key: "default_target_margin", value: toRate(f.get("default_target_margin"), 0.15) },
    { key: "warn_below", value: toRate(f.get("warn_below"), 0.3) },
    { key: "danger_below", value: toRate(f.get("danger_below"), 0.15) },
  ];
  const { error } = await db().from("settings").upsert(rows);
  if (error) throw error;
  revalidatePath("/settings");
  revalidatePath("/products");
  revalidatePath("/");
}

export async function saveAdRow(f: FormData) {
  const payload = {
    media: String(f.get("media") ?? "Meta").trim(),
    year: Math.round(toNum(f.get("year"), new Date().getFullYear())),
    month: Math.round(toNum(f.get("month"), 1)),
    spend: toNum(f.get("spend")),
    revenue: toNum(f.get("revenue")),
  };
  const { error } = await db()
    .from("ad_monthly")
    .upsert(payload, { onConflict: "media,year,month" });
  if (error) throw error;
  revalidatePath("/ads");
  revalidatePath("/");
}

export async function deleteAdRow(f: FormData) {
  const id = str(f.get("id"));
  if (!id) return;
  const { error } = await db().from("ad_monthly").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/ads");
}

/** 구글 시트에서 복사한 표를 그대로 붙여넣어 월별 실적을 넣습니다 */
export async function importAdPaste(f: FormData) {
  const text = String(f.get("paste") ?? "");
  const media = String(f.get("media") ?? "Meta");
  const year = Math.round(toNum(f.get("year"), new Date().getFullYear()));
  const rows = parsePaste(text, media, year);
  if (!rows.length) throw new Error("읽을 수 있는 줄이 없습니다. 월·광고비·전환매출 순서인지 확인하세요.");
  const { error } = await db()
    .from("ad_monthly")
    .upsert(rows, { onConflict: "media,year,month" });
  if (error) throw error;
  revalidatePath("/ads");
  revalidatePath("/");
}
