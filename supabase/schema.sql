-- Cutting Shop – Supabase / Postgres schema (all modules)
-- Money is stored as integer rupees (PKR has no practical paisa in retail). Timestamps are timestamptz; display in Asia/Karachi.
create extension if not exists "pgcrypto";

-- ───────────── Enums ─────────────
create type user_role        as enum ('owner','manager','cashier','worker');
create type gender           as enum ('male','female','other');
create type customer_tag     as enum ('vip','regular','new');
create type service_category as enum ('hair','beard','facial','color','package');
create type commission_type  as enum ('percent','fixed');
create type salary_type      as enum ('fixed','commission','fixed_commission');
create type booking_status   as enum ('booked','in_progress','completed','cancelled','no_show');
create type payment_method   as enum ('cash','jazzcash','easypaisa','bank','card');
create type sale_status      as enum ('paid','partial','udhaar','void');
create type verify_status    as enum ('not_required','pending','verified','rejected');
create type expense_category as enum ('rent','electricity','gas','water','internet','supplies','salaries','maintenance','tea_misc','other');
create type stock_move_type  as enum ('purchase','sale','use','adjust');
create type leave_type       as enum ('casual','sick','unpaid');

-- ───────────── Shop & users ─────────────
create table shops (
  id uuid primary key default gen_random_uuid(),
  name text not null, logo_url text, address text, phone text,
  timings jsonb not null default '{"open":"10:00","close":"23:00","closed_days":[]}',
  tax_pct numeric(5,2) not null default 0,
  max_discount_pct numeric(5,2) not null default 20,
  receipt_footer text default 'Shukriya! Dobara tashreef laaiye.',
  loyalty_rule jsonb not null default '{"type":"points","points_per_100":1,"redeem_value":1}', -- or {"type":"nth_free","n":10,"service_id":"..."}
  default_language text not null default 'en' check (default_language in ('en','ur')),
  created_at timestamptz not null default now()
);

create table shop_accounts ( -- shown on the "Pay Us" card
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  method payment_method not null check (method in ('jazzcash','easypaisa','bank')),
  title text not null, account_no text not null, iban text, bank_name text,
  is_active boolean not null default true
);

create table profiles ( -- 1:1 with auth.users
  id uuid primary key references auth.users on delete cascade,
  shop_id uuid not null references shops on delete cascade,
  full_name text not null, role user_role not null default 'cashier',
  worker_id uuid, -- set when role = worker
  created_at timestamptz not null default now()
);

-- ───────────── Workers ─────────────
create table workers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  name text not null, phone text not null check (phone ~ '^03[0-9]{2}-?[0-9]{7}$'),
  cnic text check (cnic ~ '^[0-9]{5}-[0-9]{7}-[0-9]$'),
  photo_url text, role_title text, joined_on date not null default current_date,
  salary_type salary_type not null default 'commission',
  fixed_salary int not null default 0, commission_pct numeric(5,2) not null default 0,
  color text, is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table profiles add constraint profiles_worker_fk foreign key (worker_id) references workers;

create table attendance (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  work_date date not null, check_in timestamptz, check_out timestamptz,
  unique (worker_id, work_date)
);

create table leaves (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  from_date date not null, to_date date not null, type leave_type not null default 'casual', reason text,
  approved boolean
);

create table worker_advances (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  amount int not null check (amount > 0), given_on date not null default current_date, note text,
  payout_id uuid -- set when deducted
);

create table worker_payouts ( -- commission settlement
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references workers on delete cascade,
  period_start date not null, period_end date not null,
  fixed_amount int not null default 0, commission_amount int not null default 0,
  advances_deducted int not null default 0,
  net_paid int generated always as (fixed_amount + commission_amount - advances_deducted) stored,
  paid_at timestamptz, method payment_method, created_by uuid references profiles
);
alter table worker_advances add constraint adv_payout_fk foreign key (payout_id) references worker_payouts;

-- ───────────── Customers ─────────────
create table customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  name text not null, phone text not null check (phone ~ '^03[0-9]{2}-?[0-9]{7}$'), whatsapp text,
  gender gender, dob date, preferred_worker_id uuid references workers on delete set null,
  notes text, photo_url text, tag customer_tag not null default 'new',
  loyalty_points int not null default 0,
  created_at timestamptz not null default now(),
  unique (shop_id, phone)
);
create index customers_search on customers using gin (to_tsvector('simple', name || ' ' || phone));

-- ───────────── Services ─────────────
create table services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  name text not null, name_ur text, category service_category not null,
  price int not null check (price >= 0), duration_min int not null default 30,
  commission_type commission_type not null default 'percent', commission_value numeric(8,2) not null default 0,
  is_active boolean not null default true
);
create table package_items ( -- services included in a package
  package_id uuid references services on delete cascade,
  service_id uuid references services on delete restrict,
  primary key (package_id, service_id)
);

-- ───────────── Bookings ─────────────
create extension if not exists btree_gist;
create table bookings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  customer_id uuid references customers on delete set null,
  worker_id uuid not null references workers,
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  status booking_status not null default 'booked',
  is_walk_in boolean not null default false, queue_no int, notes text,
  sale_id uuid, created_at timestamptz not null default now(),
  -- prevent double-booking a worker (ignores cancelled / no-show)
  exclude using gist (worker_id with =, tstzrange(starts_at, ends_at) with &&)
    where (status in ('booked','in_progress','completed'))
);
create table booking_services (
  booking_id uuid references bookings on delete cascade,
  service_id uuid references services,
  primary key (booking_id, service_id)
);

-- ───────────── Inventory ─────────────
create table products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  name text not null, sku text, purchase_price int not null default 0, sale_price int not null default 0,
  stock int not null default 0, low_stock_at int not null default 0, is_active boolean not null default true
);
create table stock_moves (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  type stock_move_type not null, qty int not null, -- +in / −out
  unit_cost int, sale_item_id uuid, note text, created_at timestamptz not null default now()
);

-- ───────────── Sales / POS ─────────────
create table sales (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  receipt_no text not null, customer_id uuid references customers on delete set null,
  subtotal int not null, discount int not null default 0, tax int not null default 0,
  total int not null, paid int not null default 0,
  status sale_status not null,
  client_id text unique, -- idempotency key from offline POS outbox
  created_by uuid references profiles, created_at timestamptz not null default now(),
  unique (shop_id, receipt_no)
);
alter table bookings add constraint bookings_sale_fk foreign key (sale_id) references sales;

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales on delete cascade,
  service_id uuid references services, product_id uuid references products,
  name text not null, qty int not null default 1, unit_price int not null,
  worker_id uuid references workers, commission int not null default 0, -- snapshot at sale time
  check (service_id is not null or product_id is not null)
);

create table payments ( -- many per sale (split payments) + udhaar recoveries
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  sale_id uuid references sales on delete cascade,
  customer_id uuid references customers,
  method payment_method not null, amount int not null check (amount > 0),
  tid text, proof_url text, -- Storage: payment-proofs/<shop>/<id>.jpg
  verification verify_status not null default 'not_required',
  verified_by uuid references profiles, verified_at timestamptz,
  provider text not null default 'manual', provider_ref text, provider_raw jsonb, -- for JazzCash / Easypaisa APIs later
  created_at timestamptz not null default now(),
  check (method in ('cash','card') or tid is not null)
);

-- Udhaar ledger = sales.total - sales.paid, plus standalone recoveries
create view customer_balances as
select c.id as customer_id, c.shop_id,
  coalesce(sum(s.total - s.paid) filter (where s.status <> 'void'), 0) as balance,
  max(s.created_at) as last_visit, count(s.id) as visits, coalesce(sum(s.total), 0) as total_spent
from customers c left join sales s on s.customer_id = c.id
group by c.id;

create table udhaar_reminders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers on delete cascade,
  sent_at timestamptz not null default now(), channel text not null default 'whatsapp', note text
);

-- ───────────── Expenses ─────────────
create table expenses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  category expense_category not null, amount int not null check (amount > 0),
  spent_on date not null default current_date, method payment_method not null default 'cash',
  note text, receipt_url text, recurring_id uuid,
  created_by uuid references profiles, created_at timestamptz not null default now()
);
create table recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  category expense_category not null, amount int not null, day_of_month int not null check (day_of_month between 1 and 28),
  note text, is_active boolean not null default true
);
alter table expenses add constraint exp_recurring_fk foreign key (recurring_id) references recurring_expenses;

-- ───────────── Cash closing ─────────────
create table cash_closings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  closing_date date not null, opening_cash int not null default 0,
  expected_cash int not null, counted_cash int not null,
  difference int generated always as (counted_cash - expected_cash) stored,
  note text, closed_by uuid references profiles, created_at timestamptz not null default now(),
  unique (shop_id, closing_date)
);

-- ───────────── Marketing ─────────────
create table message_templates (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  kind text not null check (kind in ('booking_reminder','thank_you','birthday','we_miss_you','udhaar_reminder')),
  language text not null default 'en', body text not null -- placeholders: {name} {date} {time} {amount} {shop}
);
create table loyalty_ledger (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers on delete cascade,
  sale_id uuid references sales, points int not null, reason text, created_at timestamptz not null default now()
);

-- ───────────── Marketing: coupons & WhatsApp campaigns ─────────────
create table coupons (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  code text not null, kind text not null check (kind in ('pct','flat')), value int not null check (value > 0),
  min_spend int, expires_at timestamptz, max_uses int, used int not null default 0, active boolean not null default true,
  customer_id uuid references customers(id) on delete cascade, -- personal coupon (birthday / loyalty)
  source text not null default 'manual' check (source in ('manual','birthday','loyalty','winback')),
  created_at timestamptz not null default now(),
  unique (shop_id, code)
);
alter table sales add column coupon_code text;

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  name text not null, segment text not null, message text not null, coupon_code text,
  audience uuid[] not null default '{}', sent_to uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- ───────────── Row Level Security (shop isolation + roles) ─────────────
create or replace function my_shop() returns uuid language sql stable security definer as $$ select shop_id from profiles where id = auth.uid() $$;
create or replace function my_role() returns user_role language sql stable security definer as $$ select role from profiles where id = auth.uid() $$;
create or replace function my_worker() returns uuid language sql stable security definer as $$ select worker_id from profiles where id = auth.uid() $$;

do $$ declare t text; begin
  foreach t in array array['customers','services','bookings','products','sales','payments','expenses','recurring_expenses','cash_closings','message_templates','workers','shop_accounts','coupons','campaigns'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy shop_read on %I for select using (shop_id = my_shop())', t);
    execute format('create policy staff_write on %I for all using (shop_id = my_shop() and my_role() in (''owner'',''manager'')) with check (shop_id = my_shop())', t);
  end loop;
end $$;
-- Cashier: POS + payments only
create policy cashier_sales on sales for insert with check (shop_id = my_shop() and my_role() = 'cashier');
create policy cashier_payments on payments for insert with check (shop_id = my_shop() and my_role() = 'cashier');
create policy cashier_coupon_use on coupons for update using (shop_id = my_shop() and my_role() = 'cashier') with check (shop_id = my_shop()); -- bump 'used' at checkout
-- Workers: only their own bookings
create policy worker_bookings on bookings as restrictive for select using (my_role() <> 'worker' or worker_id = my_worker());
-- Expenses hidden from cashier/worker
create policy expenses_owner on expenses as restrictive for select using (my_role() in ('owner','manager'));
-- Commission tables: owner/manager, or the worker themself
alter table worker_payouts enable row level security;
create policy payouts_read on worker_payouts for select using (my_role() in ('owner','manager') or worker_id = my_worker());
alter table worker_advances enable row level security;
create policy advances_read on worker_advances for select using (my_role() in ('owner','manager') or worker_id = my_worker());

-- Storage buckets: payment-proofs, expense-receipts, photos (private; signed URLs)
