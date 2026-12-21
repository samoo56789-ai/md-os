"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";

export interface PastedRow {
  productNo: string;
  listPrice: number | null;
  instantPrice: number | null;
  bestPrice: number | null;
  couponRate: number | null;
}

export async function createPromotion(form: {
  name: string;
  channel: string;
  startDate: string;
  endDate: string;
  benefit: string;
}) {
  const { data, error } = await db()
    .from("promotions")
    .insert({
      name: form.name.trim(),
      channel: form.channel.trim() || "네이버",
      start_date: form.startDate,
      end_date: form.endDate,
      benefit: form.benefit.trim() || null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/promotions");
  return data.id as string;
}

export async function updatePromotion(
  id: string,
  form: { name: string; startDate: string; endDate: string; benefit: string }
) {
  const { error } = await db()
    .from("promotions")
    .update({
      name: form.name.trim(),
      start_date: form.startDate,
      end_date: form.endDate,
      benefit: form.benefit.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/promotions");
}

export async function deletePromotion(id: string) {
  const { error } = await db().from("promotions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/promotions");
}

/** 붙여넣은 표로 참여상품을 통째로 교체합니다. */
export async function replaceItems(promotionId: string, rows: PastedRow[]) {
  const sb = db();

  const nos = rows.map((r) => r.productNo).filter(Boolean);
  const linkMap = new Map<
    string,
    { productId: string | null; name: string; listPrice: number | null }
  >();
  if (nos.length) {
    const { data } = await sb
      .from("naver_products")
      .select("product_no,name,list_price,product_links(product_id)")
      .in("product_no", nos);
    for (const r of (data ?? []) as any[]) {
      const pl: any = r.product_links;
      linkMap.set(r.product_no, {
        productId: Array.isArray(pl) && pl.length ? pl[0].product_id : (pl?.product_id ?? null),
        name: r.name,
        listPrice: r.list_price == null ? null : Number(r.list_price),
      });
    }
  }

  const del = await sb.from("promotion_items").delete().eq("promotion_id", promotionId);
  if (del.error) throw new Error(del.error.message);

  if (rows.length) {
    const payload = rows.map((r, i) => {
      const hit = linkMap.get(r.productNo);
      return {
        promotion_id: promotionId,
        naver_product_no: r.productNo || null,
        product_id: hit?.productId ?? null,
        name_snapshot: hit?.name ?? null,
        list_price: r.listPrice ?? hit?.listPrice ?? null,
        instant_price: r.instantPrice,
        best_price: r.bestPrice,
        coupon_rate: r.couponRate,
        sort_order: i,
      };
    });
    const ins = await sb.from("promotion_items").insert(payload);
    if (ins.error) throw new Error(ins.error.message);
  }

  revalidatePath("/promotions");
}

export async function deleteItem(itemId: string) {
  const { error } = await db().from("promotion_items").delete().eq("id", itemId);
  if (error) throw new Error(error.message);
  revalidatePath("/promotions");
}
