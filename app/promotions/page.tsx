import { getChannels, getPrograms, getProducts, getSettings } from "@/lib/data";
import { getNaverProducts, getPromotions, getPromotionItems } from "@/lib/promotions";
import { calcMargin, type Product } from "@/lib/margin";
import PromotionsClient, { type ViewItem, type ViewPromotion } from "./PromotionsClient";

export const dynamic = "force-dynamic";

export default async function PromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const sp = await searchParams;

  const [channels, programs, products, opts, naver, promos] = await Promise.all([
    getChannels(),
    getPrograms(),
    getProducts(),
    getSettings(),
    getNaverProducts(),
    getPromotions(),
  ]);

  const selectedId =
    sp?.id && promos.some((p) => p.id === sp.id) ? sp.id : (promos[0]?.id ?? null);
  const items = selectedId ? await getPromotionItems(selectedId) : [];

  const prodById = new Map(products.map((p) => [p.id, p]));
  const chById = new Map(channels.map((c) => [c.id, c]));
  const navById = new Map(naver.map((n) => [n.productNo, n]));
  const danger = opts.dangerBelow ?? 0.15;

  /** 쿠폰은 가격에 이미 반영돼 있으므로 쿠폰 항목을 비우고 판매가만 바꿔 계산합니다. */
  function marginAt(base: Product, price: number | null) {
    if (price == null || price <= 0) return null;
    const ch = chById.get(base.channelId);
    if (!ch) return null;
    const p: Product = {
      ...base,
      salePriceOverride: price,
      itemCouponType: "",
      itemCouponValue: 0,
      cartCouponType: "",
      cartCouponValue: 0,
    };
    return calcMargin(p, ch, opts, programs);
  }

  const viewItems: ViewItem[] = items.map((it) => {
    const base = it.productId ? prodById.get(it.productId) : undefined;
    const nav = it.naverProductNo ? navById.get(it.naverProductNo) : undefined;
    const mInstant = base ? marginAt(base, it.instantPrice) : null;
    const mBest = base ? marginAt(base, it.bestPrice) : null;
    const listPrice = it.listPrice ?? nav?.listPrice ?? base?.listPrice ?? null;

    return {
      id: it.id,
      productNo: it.naverProductNo,
      name: it.nameSnapshot ?? nav?.name ?? base?.name ?? "(이름 없음)",
      linked: !!base,
      stock: nav?.stock ?? null,
      listPrice,
      instantPrice: it.instantPrice,
      bestPrice: it.bestPrice,
      couponRate: it.couponRate,
      instantDiscountRate:
        listPrice && it.instantPrice ? 1 - it.instantPrice / listPrice : null,
      bestDiscountRate: listPrice && it.bestPrice ? 1 - it.bestPrice / listPrice : null,
      instantMargin: mInstant ? mInstant.marginRate : null,
      bestMargin: mBest ? mBest.marginRate : null,
      bestProfit: mBest ? mBest.profit : null,
      breakevenRoas: mBest ? mBest.breakevenRoas : null,
      alert: mBest ? mBest.marginRate < danger : false,
    };
  });

  const viewPromos: ViewPromotion[] = promos.map((p) => ({
    id: p.id,
    name: p.name,
    channel: p.channel,
    startDate: p.startDate,
    endDate: p.endDate,
    benefit: p.benefit,
  }));

  return (
    <PromotionsClient
      promotions={viewPromos}
      selectedId={selectedId}
      items={viewItems}
      dangerBelow={danger}
      naverCount={naver.length}
      linkedCount={naver.filter((n) => n.productId).length}
    />
  );
}
