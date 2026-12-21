import { db } from "./supabase";

export interface NaverProduct {
  productNo: string;
  name: string;
  stock: number | null;
  listPrice: number | null;
  salePrice: number | null;
  /** 원가표 상품 id (product_links 로 연결된 것) */
  productId: string | null;
}

export interface Promotion {
  id: string;
  name: string;
  channel: string;
  startDate: string;
  endDate: string;
  benefit: string | null;
  note: string | null;
}

export interface PromotionItem {
  id: string;
  promotionId: string;
  naverProductNo: string | null;
  productId: string | null;
  nameSnapshot: string | null;
  listPrice: number | null;
  instantPrice: number | null;
  bestPrice: number | null;
  couponRate: number | null;
  sortOrder: number;
}

const toPromo = (r: any): Promotion => ({
  id: r.id,
  name: r.name,
  channel: r.channel,
  startDate: r.start_date,
  endDate: r.end_date,
  benefit: r.benefit,
  note: r.note,
});

const toItem = (r: any): PromotionItem => ({
  id: r.id,
  promotionId: r.promotion_id,
  naverProductNo: r.naver_product_no,
  productId: r.product_id,
  nameSnapshot: r.name_snapshot,
  listPrice: r.list_price == null ? null : Number(r.list_price),
  instantPrice: r.instant_price == null ? null : Number(r.instant_price),
  bestPrice: r.best_price == null ? null : Number(r.best_price),
  couponRate: r.coupon_rate == null ? null : Number(r.coupon_rate),
  sortOrder: r.sort_order ?? 0,
});

/** 네이버 상품 + 원가표 연결 정보 */
export async function getNaverProducts(): Promise<NaverProduct[]> {
  const { data, error } = await db()
    .from("naver_products")
    .select("product_no,name,stock,list_price,sale_price,product_links(product_id)")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    productNo: r.product_no,
    name: r.name,
    stock: r.stock == null ? null : Number(r.stock),
    listPrice: r.list_price == null ? null : Number(r.list_price),
    salePrice: r.sale_price == null ? null : Number(r.sale_price),
    productId:
      Array.isArray(r.product_links) && r.product_links.length
        ? r.product_links[0].product_id
        : (r.product_links?.product_id ?? null),
  }));
}

export async function getPromotions(): Promise<Promotion[]> {
  const { data, error } = await db()
    .from("promotions")
    .select("*")
    .order("start_date", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(toPromo);
}

export async function getPromotionItems(promotionId: string): Promise<PromotionItem[]> {
  const { data, error } = await db()
    .from("promotion_items")
    .select("*")
    .eq("promotion_id", promotionId)
    .order("sort_order");
  if (error) throw error;
  return (data ?? []).map(toItem);
}
