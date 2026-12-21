import type { AdRow } from "./data";

export interface AdMonth extends AdRow {
  roas: number;
  /** 한계 ROAS = (이번달 매출 − 지난달 매출) ÷ (이번달 광고비 − 지난달 광고비) */
  marginalRoas: number | null;
  deltaSpend: number | null;
  contribution: number;       // 공헌이익 = 광고비 × (ROAS ÷ 손익분기 − 1)
  signal: "증액" | "유지" | "감액" | "-";
}

/**
 * 올해 가장 비싼 실수를 막는 계산입니다.
 * 평균 ROAS 가 좋아 보여도, 늘린 돈이 간 자리의 ROAS(한계)가 손익분기 아래면 증액은 손해입니다.
 */
export function analyze(rows: AdRow[], breakevenRoas: number): AdMonth[] {
  const by = new Map<string, AdRow[]>();
  for (const r of rows) {
    const k = r.media;
    if (!by.has(k)) by.set(k, []);
    by.get(k)!.push(r);
  }
  const out: AdMonth[] = [];
  for (const [, list] of by) {
    list.sort((a, b) => a.year - b.year || a.month - b.month);
    list.forEach((r, i) => {
      const prev = list[i - 1];
      const roas = r.spend > 0 ? r.revenue / r.spend : 0;
      let marginal: number | null = null;
      let deltaSpend: number | null = null;
      if (prev) {
        deltaSpend = r.spend - prev.spend;
        // 광고비가 거의 그대로면 한계 ROAS 는 의미가 없습니다
        marginal =
          Math.abs(deltaSpend) > Math.max(prev.spend * 0.03, 10000)
            ? (r.revenue - prev.revenue) / deltaSpend
            : null;
      }
      const contribution =
        breakevenRoas > 0 ? r.spend * (roas / breakevenRoas - 1) : 0;

      let signal: AdMonth["signal"] = "-";
      if (marginal != null) {
        if (marginal >= breakevenRoas * 1.4) signal = "증액";
        else if (marginal >= breakevenRoas) signal = "유지";
        else signal = "감액";
      } else if (roas > 0 && breakevenRoas > 0) {
        signal = roas >= breakevenRoas ? "유지" : "감액";
      }
      out.push({ ...r, roas, marginalRoas: marginal, deltaSpend, contribution, signal });
    });
  }
  return out.sort(
    (a, b) => a.media.localeCompare(b.media) || a.year - b.year || a.month - b.month
  );
}

/** 시트에서 복사한 표를 붙여넣기로 파싱 (탭 / 쉼표 / 공백 구분) */
export function parsePaste(text: string, defaultMedia = "Meta", defaultYear = 2026) {
  const out: Omit<AdRow, "id" | "note">[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const cells = line.split(/\t|,|\s{2,}/).map((c) => c.trim()).filter(Boolean);
    if (!cells.length) continue;
    if (/매체|광고비|month|media/i.test(cells[0])) continue; // 머리글

    let media = defaultMedia, year = defaultYear;
    let nums: number[] = [];
    for (const c of cells) {
      const cleaned = c.replace(/[,₩원\s%]/g, "");
      if (/^-?\d+(\.\d+)?$/.test(cleaned)) nums.push(Number(cleaned));
      else if (/meta|페이스북|메타/i.test(c)) media = "Meta";
      else if (/google|구글|애즈/i.test(c)) media = "Google";
      else if (/naver|네이버/i.test(c)) media = "Naver";
    }
    if (nums.length < 3) continue;
    // [연, 월, 광고비, 매출] 또는 [월, 광고비, 매출]
    if (nums.length >= 4 && nums[0] > 2000) {
      year = nums[0];
      out.push({ media, year, month: nums[1], spend: nums[2], revenue: nums[3] });
    } else {
      out.push({ media, year, month: nums[0], spend: nums[1], revenue: nums[2] });
    }
  }
  return out.filter((r) => r.month >= 1 && r.month <= 12);
}
