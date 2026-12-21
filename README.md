# MD 판단 OS

원가 · 마진 · 행사 · 광고 판단을 한 곳에서. Next.js + Supabase + Vercel.

```
대시보드          하한선 미만 상품 · 매체별 증액 신호
원가표            134개 상품 조회 · 수정 · 추가, 마진 실시간 재계산
행사 시뮬레이터    할인·쿠폰·증정을 걸어보고 마진·재고 소진일 확인
광고 증액 판단기   한계 ROAS 로 증액/유지/감액 판정
설정              채널 요율 · 기준선
```

\---

## 설치 — 30분

### 1\. Supabase 프로젝트 만들기

1. [https://supabase.com](https://supabase.com) 가입 → **New project**
2. 프로젝트가 켜지면 왼쪽 **SQL Editor** 열기
3. `supabase/schema.sql` 전체 복사 → 붙여넣기 → **Run**
4. 이어서 `supabase/seed.sql` 전체 복사 → 붙여넣기 → **Run**

   * 상품 134건, 채널 7개, 광고 실적 15개월이 들어갑니다
5. **Settings → API** 에서 두 값을 복사해 둡니다

   * `Project URL` https://hfawvxfflpwxyoxsvzrc.supabase.co/rest/v1/
   * `service\_role` 키 (⚠️ `anon` 키 아닙니다)sb\_publishable\_ZNPOXuKPRlxjvm1Wrg8blQ\_tzgvbIds

### 2\. GitHub 에 올리기

```bash
git init
git add .
git commit -m "MD 판단 OS"
gh repo create md-os --private --source=. --push
```

### 3\. Vercel 배포

1. [https://vercel.com](https://vercel.com) → **Add New → Project** → 방금 만든 레포 선택
2. **Environment Variables** 에 3개 입력

|Key|Value|
|-|-|
|`NEXT\_PUBLIC\_SUPABASE\_URL`|Supabase Project URL|
|`SUPABASE\_SERVICE\_ROLE\_KEY`|Supabase service\_role 키|
|`SITE\_PASSWORD`|원하는 비밀번호|

3. **Deploy**

끝입니다. 접속하면 비밀번호를 묻습니다.

\---

## 숫자가 엑셀과 같은지

`트레벤스\_마진자동계산\_팩세이프.xlsx` 134개 행을 그대로 재현합니다.

```bash
npm test
```

> 134행 × 10항목, 오차 0.01원 미만으로 전부 일치합니다.

채널 요율은 엑셀 현행값(수수료 8% · 광고 18% · 창고 1%)으로 넣어두어
**이관 직후 숫자가 달라지지 않습니다.** 설정에서 실제 요율로 바꾸면 그때부터 정확해집니다.

\---

## 엑셀에서 고친 것

||엑셀|사이트|
|-|-|-|
|평균 마진율|`SUM(W…)` — W는 **총비용**. 77.92% 로 표시|이익 기준 **22.08%**|
|총 이익액|같은 오류 + 범위가 134행까지|전 행, 이익 기준|
|주의 상품 수|`COUNTIF(Y,"주의")` — Y는 숫자열. **0건** 으로 표시|상태 기준 **131건**|
|수수료|전 상품 8% 고정, 채널 요율표가 안 쓰임|**채널별 자동 적용**|
|광고비·창고비|전 상품 18% · 1% 고정|**채널별 적용**|
|기타비용|수수료율 자리에 들어가 금액 입력 시 폭발|비용으로만 처리|
|94행 V 힙색|N열에 `\*1.1` 오타 — VAT 미차감, 마진 4.6%p 과대|정상 처리|

\---

## 손익분기 ROAS

고정 상수를 쓰지 않고 **원가표에서 역산**합니다.

```
공헌마진 = 최종판매가 − 원가 − 택배 − 수수료 − 리뷰적립 − 기타
손익분기 ROAS = 1 ÷ 공헌마진율
```

광고비·창고비는 빼기 **전** 값입니다. 광고 효율을 재는 기준이라 광고비를 미리 빼면 이중계상입니다.

현재 원가표 기준: 할인 후 **243%**, 정상가 **176%**.

\---

## 한계 ROAS

```
한계 ROAS = (이번달 전환매출 − 지난달) ÷ (이번달 광고비 − 지난달)
```

|신호|조건|
|-|-|
|🟢 증액|손익분기 × 1.4 이상|
|⚪ 유지|손익분기 이상|
|🔴 감액|손익분기 미만|

광고비 변동이 3% 미만인 달은 계산하지 않습니다.

\---

## 구조

```
app/
  page.tsx                대시보드
  products/               원가표 (CRUD)
  simulator/              행사 시뮬레이터
  ads/                    광고 증액 판단기
  settings/               채널 요율
  actions.ts              서버 액션 (저장·삭제·붙여넣기)
lib/
  margin.ts               마진 계산 엔진
  ads.ts                  한계 ROAS 분석
  data.ts                 Supabase 조회
  auth.ts                 비밀번호 토큰
middleware.ts             비밀번호 없으면 /login
supabase/
  schema.sql              테이블
  seed.sql                초기 데이터
tests/engine.test.mjs     엑셀 대조 테스트
```

`service\_role` 키는 서버에서만 씁니다. 모든 테이블에 RLS를 켜고 정책을 두지 않아
anon 키로는 아무것도 읽히지 않습니다.

\---

## 다음에 붙일 것

* 재고 연동 — 이지어드민 엑셀 업로드 → 시뮬레이터 「가용 재고」 자동 채움
* 채널 통합 매출 — 자사몰·네이버·쿠팡·무신사를 한 축에, 행사 기간 겹쳐 카니발 감지
* 판단 기록 — 무엇을 보고 무엇을 바꿨나

