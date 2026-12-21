-- ============================================================
-- MD 판단 OS — 스키마
-- Supabase > SQL Editor 에 이 파일을 통째로 붙여넣고 Run
-- ============================================================

create extension if not exists "pgcrypto";

-- ── 채널 요율 ────────────────────────────────────────────────
create table if not exists channels (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique,
  payment_fee   numeric not null default 0,   -- 결제 수수료
  sales_fee     numeric not null default 0,   -- 판매 · 브랜드스토어 수수료
  shipping_fee  numeric not null default 0,   -- 배송(N배송 등) 수수료
  ad_rate       numeric not null default 0,   -- 광고비 비율
  storage_rate  numeric not null default 0,   -- 창고비 비율
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);

-- ── 채널 선택 프로그램 (슈퍼특가 · 슈퍼적립 · 슈퍼단골 …) ─────
create table if not exists channel_programs (
  id          uuid primary key default gen_random_uuid(),
  channel_id  uuid not null references channels(id) on delete cascade,
  name        text not null,
  rate        numeric not null default 0,
  -- true  = 소비자가를 깎는 할인
  -- false = 판매자가 부담하는 비용
  is_discount boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ── 상품 원가표 ──────────────────────────────────────────────
create table if not exists products (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null,
  brand               text,
  line                text,                    -- NEO · EXP · V어반 …
  variant             text,                    -- 외부몰 · 도착보장
  colors              int default 1,
  channel_id          uuid references channels(id) on delete set null,

  list_price          numeric not null default 0,  -- 정상가 (VAT 포함)
  discount_rate       numeric not null default 0,
  sale_price_override numeric,                     -- 판매가 직접 입력
  item_coupon_type    text default '',             -- '%' | '원' | ''
  item_coupon_value   numeric not null default 0,
  cart_coupon_type    text default '',
  cart_coupon_value   numeric not null default 0,

  cost                numeric not null default 0,  -- 원가 (VAT 제외)
  shipping_cost       numeric not null default 0,  -- 택배비 (VAT 제외)
  review_point        numeric not null default 0,
  etc_cost            numeric not null default 0,

  target_margin       numeric,
  note                text,
  active              boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists products_name_idx on products (name);
create index if not exists products_channel_idx on products (channel_id);

-- ── 전역 설정 ────────────────────────────────────────────────
create table if not exists settings (
  key   text primary key,
  value numeric not null
);

-- ── 월별 광고 실적 (증액 판단기) ─────────────────────────────
create table if not exists ad_monthly (
  id       uuid primary key default gen_random_uuid(),
  media    text not null,          -- Meta · Google · Naver …
  year     int not null,
  month    int not null,
  spend    numeric not null default 0,
  revenue  numeric not null default 0,
  note     text,
  unique (media, year, month)
);

-- ── 수정 이력 (원가 변경 추적) ───────────────────────────────
create table if not exists product_history (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid,
  name       text,
  field      text,
  old_value  text,
  new_value  text,
  changed_at timestamptz not null default now()
);

-- updated_at 자동 갱신
create or replace function touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

drop trigger if exists products_touch on products;
create trigger products_touch before update on products
  for each row execute function touch_updated_at();

-- ── RLS ──────────────────────────────────────────────────────
-- 사이트는 서버에서만 service_role 키로 접근합니다.
-- anon 키로는 아무것도 못 읽도록 RLS 를 켜고 정책을 두지 않습니다.
alter table channels          enable row level security;
alter table channel_programs  enable row level security;
alter table products          enable row level security;
alter table settings          enable row level security;
alter table ad_monthly        enable row level security;
alter table product_history   enable row level security;
