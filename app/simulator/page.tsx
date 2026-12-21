import SimulatorClient from "./SimulatorClient";
import { getChannels, getPrograms, getProducts, getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [products, channels, programs, opts] = await Promise.all([
    getProducts(), getChannels(), getPrograms(), getSettings(),
  ]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">행사 시뮬레이터</h1>
        <p className="text-sm text-slate-500">
          할인·쿠폰·증정을 걸어보고 마진이 하한선 아래로 가는지, 재고로 행사 기간을 버티는지 확인합니다.
        </p>
      </div>
      <SimulatorClient products={products} channels={channels} programs={programs} opts={opts} />
    </div>
  );
}
