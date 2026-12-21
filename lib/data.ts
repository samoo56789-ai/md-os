import { db } from "./supabase";
import type { ChannelProgram, ChannelRates, Product, CalcOptions } from "./margin";

export interface AdRow {
  id: string; media: string; year: number; month: number;
  spend: number; revenue: number; note: string | null;
}

const toCh = (r: any): ChannelRates => ({
  id: r.id, name: r.name,
  paymentFee: Number(r.payment_fee), salesFee: Number(r.sales_fee),
  shippingFee: Number(r.shipping_fee), adRate: Number(r.ad_rate),
  storageRate: Number(r.storage_rate),
});

const toProd = (r: any): Product => ({
  id: r.id, name: r.name, brand: r.brand, line: r.line, variant: r.variant,
  colors: r.colors, channelId: r.channel_id,
  listPrice: Number(r.list_price), discountRate: Number(r.discount_rate),
  salePriceOverride: r.sale_price_override == null ? null : Number(r.sale_price_override),
  itemCouponType: (r.item_coupon_type ?? "") as any,
  itemCouponValue: Number(r.item_coupon_value),
  cartCouponType: (r.cart_coupon_type ?? "") as any,
  cartCouponValue: Number(r.cart_coupon_value),
  cost: Number(r.cost), shippingCost: Number(r.shipping_cost),
  reviewPoint: Number(r.review_point), etcCost: Number(r.etc_cost),
  targetMargin: r.target_margin == null ? null : Number(r.target_margin),
  note: r.note, active: r.active,
});

export async function getChannels(): Promise<ChannelRates[]> {
  const { data, error } = await db().from("channels").select("*").order("sort_order");
  if (error) throw error;
  return (data ?? []).map(toCh);
}

export async function getPrograms(): Promise<ChannelProgram[]> {
  const { data, error } = await db().from("channel_programs").select("*");
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id, channelId: r.channel_id, name: r.name,
    rate: Number(r.rate), isDiscount: !!r.is_discount,
  }));
}

export async function getProducts(): Promise<Product[]> {
  const { data, error } = await db()
    .from("products").select("*").order("name").order("variant");
  if (error) throw error;
  return (data ?? []).map(toProd);
}

export async function getSettings(): Promise<CalcOptions> {
  const { data } = await db().from("settings").select("*");
  const m = new Map((data ?? []).map((r: any) => [r.key, Number(r.value)]));
  return {
    vatRate: m.get("vat_rate") ?? 0.1,
    defaultTargetMargin: m.get("default_target_margin") ?? 0.15,
    warnBelow: m.get("warn_below") ?? 0.3,
    dangerBelow: m.get("danger_below") ?? 0.15,
  };
}

export async function getAds(): Promise<AdRow[]> {
  const { data, error } = await db()
    .from("ad_monthly").select("*").order("media").order("year").order("month");
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id, media: r.media, year: r.year, month: r.month,
    spend: Number(r.spend), revenue: Number(r.revenue), note: r.note,
  }));
}
