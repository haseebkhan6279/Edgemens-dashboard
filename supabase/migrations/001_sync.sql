-- Cutting Dashboard: cloud sync tables.
-- Run once in Supabase → SQL Editor → New query → paste → Run.
--
-- The app keeps working offline: every record is saved on the phone first and pushed here when online.
-- Each record (customer, sale, booking, …) is one row; `kind` says which list it belongs to and
-- `data` holds the record exactly as the app uses it. Deletes are soft (deleted = true) so other
-- phones learn about them on their next sync.

create table if not exists shops (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My Shop',
  created_at timestamptz not null default now()
);

create table if not exists shop_members (
  shop_id uuid not null references shops on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'owner',
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);

create table if not exists records (
  shop_id uuid not null references shops on delete cascade,
  kind text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (shop_id, kind, id)
);
create index if not exists records_sync_idx on records (shop_id, updated_at);

-- The server sets the time, so phones with a wrong clock still sync correctly.
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists records_touch on records;
create trigger records_touch before insert or update on records for each row execute function touch_updated_at();

-- Security: a signed-in person can only see and change the shops they belong to.
create or replace function is_member(s uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from shop_members where shop_id = s and user_id = auth.uid())
$$;

alter table shops enable row level security;
alter table shop_members enable row level security;
alter table records enable row level security;

drop policy if exists shops_read on shops;
create policy shops_read on shops for select using (is_member(id));
drop policy if exists shops_update on shops;
create policy shops_update on shops for update using (is_member(id)) with check (is_member(id));

drop policy if exists members_read on shop_members;
create policy members_read on shop_members for select using (user_id = auth.uid());

drop policy if exists records_all on records;
create policy records_all on records for all using (is_member(shop_id)) with check (is_member(shop_id));

-- Called by the app after sign-in: returns the person's shop, creating one on first use.
create or replace function my_shop_id(shop_name text default 'My Shop') returns uuid
language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select shop_id into s from shop_members where user_id = auth.uid() order by created_at limit 1;
  if s is null then
    insert into shops (name) values (coalesce(nullif(shop_name, ''), 'My Shop')) returning id into s;
    insert into shop_members (shop_id, user_id, role) values (s, auth.uid(), 'owner');
  end if;
  return s;
end $$;

revoke all on function my_shop_id(text) from public, anon;
grant execute on function my_shop_id(text) to authenticated;
grant select, insert, update, delete on records to authenticated;
grant select, update on shops to authenticated;
grant select on shop_members to authenticated;
