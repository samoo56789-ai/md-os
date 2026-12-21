import ProductsClient from "./ProductsClient";
import { getChannels, getPrograms, getProducts, getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [products, channels, programs, opts] = await Promise.all([
    getProducts(), getChannels(), getPrograms(), getSettings(),
  ]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">원가표</h1>
        <p className="text-sm text-slate-500">
          수정하면 마진·손익분기 ROAS가 바로 다시 계산됩니다. 채널을 바꾸면 수수료·광고비 요율도 함께 바뀝니다.
        </p>
      </div>
      <ProductsClient products={products} channels={channels} programs={programs} opts={opts} />
    </div>
  );
}
