-- PHASE 2A (REVIEW ONLY - TESTING PROJECT ONLY). Do not run on production.
-- Adds persisted money breakdown. Prices are VAT-inclusive: tax_amount is the VAT
-- already contained in subtotal, never added on top.
begin;

alter table public.orders
  add column if not exists tax_rate     numeric(5,2)  not null default 12 check (tax_rate >= 0),
  add column if not exists subtotal     numeric(12,2) not null default 0   check (subtotal >= 0),
  add column if not exists tax_amount   numeric(12,2) not null default 0   check (tax_amount >= 0),
  add column if not exists delivery_fee numeric(12,2) not null default 0   check (delivery_fee >= 0),
  add column if not exists is_rush      boolean       not null default false,
  add column if not exists rush_fee     numeric(12,2) not null default 0   check (rush_fee >= 0);

-- Backfill existing rows: no separate fees were recorded before, so subtotal = total.
update public.orders
   set subtotal   = total,
       tax_amount = round(total * tax_rate / (100 + tax_rate), 2)
 where subtotal = 0 and total > 0;

-- Existing insert paths (guest RPC, authenticated route) do not send these columns yet.
-- Derive them so those paths keep working until Phase 3 updates the backend.
create or replace function public.eats_ria_order_money_defaults()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.subtotal = 0 and new.total > 0 then
    new.subtotal := new.total - new.delivery_fee - new.rush_fee;
  end if;
  if new.tax_amount = 0 and new.subtotal > 0 then
    new.tax_amount := round(new.subtotal * new.tax_rate / (100 + new.tax_rate), 2);
  end if;
  return new;
end;
$$;

drop trigger if exists eats_ria_orders_money_defaults on public.orders;
create trigger eats_ria_orders_money_defaults
  before insert or update of total, subtotal, delivery_fee, rush_fee, tax_rate on public.orders
  for each row execute function public.eats_ria_order_money_defaults();

-- NOT VALID: enforced for new/changed rows; run VALIDATE after reviewing old data.
alter table public.orders drop constraint if exists orders_total_breakdown_check;
alter table public.orders add constraint orders_total_breakdown_check
  check (total = subtotal + delivery_fee + rush_fee) not valid;

alter table public.orders drop constraint if exists orders_rush_fee_check;
alter table public.orders add constraint orders_rush_fee_check
  check ((is_rush and rush_fee > 0) or (not is_rush and rush_fee = 0)) not valid;

alter table public.orders drop constraint if exists orders_pickup_rules_check;
alter table public.orders add constraint orders_pickup_rules_check
  check (
    fulfillment <> 'Personal Pickup'
    or (delivery_fee = 0 and courier = 'Not applicable')
  ) not valid;

comment on column public.orders.tax_amount is
  'VAT portion included in subtotal (VAT-inclusive pricing, default 12%).';

commit;
-- After reviewing historical rows:
--   alter table public.orders validate constraint orders_total_breakdown_check;
--   alter table public.orders validate constraint orders_rush_fee_check;
--   alter table public.orders validate constraint orders_pickup_rules_check;
