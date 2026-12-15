-- Avalon One, Línea de Crédito (phase 1): schema.
--
-- Spec: odd/tasks/avalon-one-lc-phase1.md (S2-S8).
--
-- Design notes:
--   * ad_accounts (paid media) is NOT altered. LC accounts live in
--     lc_ad_accounts and may optionally point to an ad_accounts row: a client
--     can have Línea de Crédito, paid media, both or neither.
--   * Every child row carries client_id and references its parent through a
--     composite (id, client_id) foreign key, so a row can never point to an
--     account, billing entity or order of another client.
--   * RLS cannot hide a single column, so internal data (agency, fee) lives in
--     separate staff-only tables.
--   * Clients never insert directly: orders go through lc_submit_order(), which
--     creates the order and its lines in one transaction.
--   * Time zones are stored as IANA names (America/Argentina/Buenos_Aires); the
--     GMT-3 default lives in the form, not here.
--   * Platforms: meta and tiktok for now.

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------

create or replace function public.lc_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Clients with Línea de Crédito
-- ---------------------------------------------------------------------------

create table public.lc_clients (
  client_id    uuid primary key references public.clients(id) on delete restrict,
  payment_mode text not null check (payment_mode in ('prepago', 'postpago')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Billing entities (CUIT, razón social, condición frente al IVA)
-- ---------------------------------------------------------------------------

create table public.lc_billing_entities (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.lc_clients(client_id) on delete restrict,
  cuit          text not null check (cuit ~ '^[0-9]{11}$'),
  legal_name    text not null check (length(trim(legal_name)) > 0),
  vat_condition text not null check (vat_condition in (
    'responsable_inscripto', 'monotributista', 'exento', 'consumidor_final'
  )),
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (client_id, cuit),
  unique (id, client_id)
);

-- ---------------------------------------------------------------------------
-- LC ad accounts (independent from paid media ad_accounts)
-- ---------------------------------------------------------------------------

create table public.lc_ad_accounts (
  id                        uuid primary key default gen_random_uuid(),
  client_id                 uuid not null references public.lc_clients(client_id) on delete restrict,
  platform                  text not null check (platform in ('meta', 'tiktok')),
  external_account_id       text not null check (length(trim(external_account_id)) > 0),
  name                      text not null check (length(trim(name)) > 0),
  business_manager_id       text,  -- BM on Meta, BC on TikTok
  timezone                  text not null,  -- IANA name
  currency                  text not null check (currency ~ '^[A-Z]{3}$'),
  tiktok_category           text,
  tiktok_email              text,
  tiktok_website            text,
  spend_limit               numeric(14, 2) not null default 0 check (spend_limit >= 0),
  default_billing_entity_id uuid,
  ad_account_id             text references public.ad_accounts(id) on delete set null,
  archived_at               timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (platform, external_account_id),
  unique (id, client_id),
  foreign key (default_billing_entity_id, client_id)
    references public.lc_billing_entities(id, client_id) on delete restrict,
  check (platform = 'tiktok' or (tiktok_category is null and tiktok_email is null and tiktok_website is null))
);

create index lc_ad_accounts_client_idx on public.lc_ad_accounts(client_id);
create index lc_ad_accounts_ad_account_idx on public.lc_ad_accounts(ad_account_id) where ad_account_id is not null;

-- ---------------------------------------------------------------------------
-- Internal: agencies and the default agency per account (staff only)
-- ---------------------------------------------------------------------------

create table public.lc_agencies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.lc_ad_account_agency (
  lc_ad_account_id uuid primary key references public.lc_ad_accounts(id) on delete cascade,
  agency_id        uuid not null references public.lc_agencies(id) on delete restrict,
  updated_at       timestamptz not null default now()
);

create index lc_ad_account_agency_agency_idx on public.lc_ad_account_agency(agency_id);

-- ---------------------------------------------------------------------------
-- Internal: fee per client and platform (staff only, used from phase 2)
-- ---------------------------------------------------------------------------

create table public.lc_fees (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.lc_clients(client_id) on delete restrict,
  platform    text not null check (platform in ('meta', 'tiktok')),
  fee_percent numeric(5, 2) not null check (fee_percent >= 0 and fee_percent <= 100),
  notes       text,  -- volume tiers or intermediary fee, until they get a model
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (client_id, platform)
);

-- ---------------------------------------------------------------------------
-- Orders and order lines
-- ---------------------------------------------------------------------------

create table public.lc_orders (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.lc_clients(client_id) on delete restrict,
  created_by uuid references auth.users(id) on delete set null,
  status     text not null default 'pendiente'
             check (status in ('pendiente', 'pagado', 'cargado', 'cancelado')),
  notes      text check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, client_id)
);

create index lc_orders_client_created_idx on public.lc_orders(client_id, created_at desc);
create index lc_orders_status_created_idx on public.lc_orders(status, created_at desc);

create table public.lc_order_items (
  id                         uuid primary key default gen_random_uuid(),
  order_id                   uuid not null,
  client_id                  uuid not null,
  operation                  text not null check (operation in ('alta_y_carga', 'carga', 'quita_saldo', 'traspaso')),
  lc_ad_account_id           uuid,  -- source account; null only for alta_y_carga
  destination_lc_ad_account_id uuid,  -- traspaso only
  new_account                jsonb,  -- alta_y_carga only: name, platform, business_manager_id, timezone, currency, tiktok_*
  amount                     numeric(14, 2) not null check (amount > 0 and amount <> 'NaN'),  -- quita_saldo subtracts by operation, never negative
  currency                   text not null check (currency ~ '^[A-Z]{3}$'),
  detail                     text check (length(detail) <= 2000),
  billing_entity_id          uuid not null,
  created_at                 timestamptz not null default now(),
  foreign key (order_id, client_id)
    references public.lc_orders(id, client_id) on delete cascade,
  foreign key (lc_ad_account_id, client_id)
    references public.lc_ad_accounts(id, client_id) on delete restrict,
  foreign key (destination_lc_ad_account_id, client_id)
    references public.lc_ad_accounts(id, client_id) on delete restrict,
  foreign key (billing_entity_id, client_id)
    references public.lc_billing_entities(id, client_id) on delete restrict,
  check (
    case operation
      when 'alta_y_carga' then
        lc_ad_account_id is null and destination_lc_ad_account_id is null
        and new_account is not null and jsonb_typeof(new_account) = 'object'
        and pg_column_size(new_account) < 4096
        and new_account ?& array['name', 'platform', 'timezone', 'currency']
        and new_account ->> 'platform' in ('meta', 'tiktok')
        and (new_account ->> 'platform' = 'meta'
             or new_account ?& array['tiktok_category', 'tiktok_email', 'tiktok_website'])
      when 'traspaso' then
        lc_ad_account_id is not null and destination_lc_ad_account_id is not null
        and destination_lc_ad_account_id <> lc_ad_account_id and new_account is null
      else
        lc_ad_account_id is not null and destination_lc_ad_account_id is null
        and new_account is null
    end
  )
);

create index lc_order_items_order_idx on public.lc_order_items(order_id);
create index lc_order_items_account_idx on public.lc_order_items(lc_ad_account_id) where lc_ad_account_id is not null;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create trigger lc_clients_updated_at before update on public.lc_clients
  for each row execute function public.lc_set_updated_at();
create trigger lc_billing_entities_updated_at before update on public.lc_billing_entities
  for each row execute function public.lc_set_updated_at();
create trigger lc_ad_accounts_updated_at before update on public.lc_ad_accounts
  for each row execute function public.lc_set_updated_at();
create trigger lc_agencies_updated_at before update on public.lc_agencies
  for each row execute function public.lc_set_updated_at();
create trigger lc_ad_account_agency_updated_at before update on public.lc_ad_account_agency
  for each row execute function public.lc_set_updated_at();
create trigger lc_fees_updated_at before update on public.lc_fees
  for each row execute function public.lc_set_updated_at();
create trigger lc_orders_updated_at before update on public.lc_orders
  for each row execute function public.lc_set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.lc_clients           enable row level security;
alter table public.lc_billing_entities  enable row level security;
alter table public.lc_ad_accounts       enable row level security;
alter table public.lc_agencies          enable row level security;
alter table public.lc_ad_account_agency enable row level security;
alter table public.lc_fees              enable row level security;
alter table public.lc_orders            enable row level security;
alter table public.lc_order_items       enable row level security;

-- Staff: full access on every LC table.
create policy lc_clients_staff_all on public.lc_clients for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));
create policy lc_billing_entities_staff_all on public.lc_billing_entities for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));
create policy lc_ad_accounts_staff_all on public.lc_ad_accounts for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));
create policy lc_agencies_staff_all on public.lc_agencies for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));
create policy lc_ad_account_agency_staff_all on public.lc_ad_account_agency for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));
create policy lc_fees_staff_all on public.lc_fees for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));
create policy lc_orders_staff_all on public.lc_orders for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));
create policy lc_order_items_staff_all on public.lc_order_items for all to authenticated
  using ((select public.is_lc_staff())) with check ((select public.is_lc_staff()));

-- Client: read-only on its own rows. No policy on agencies or fees.
-- Archived accounts and billing entities stay readable (history), the form
-- filters them out.
create policy lc_clients_client_select on public.lc_clients for select to authenticated
  using (client_id = (select public.lc_user_client_id()));
create policy lc_billing_entities_client_select on public.lc_billing_entities for select to authenticated
  using (client_id = (select public.lc_user_client_id()));
create policy lc_ad_accounts_client_select on public.lc_ad_accounts for select to authenticated
  using (client_id = (select public.lc_user_client_id()));
create policy lc_orders_client_select on public.lc_orders for select to authenticated
  using (client_id = (select public.lc_user_client_id()));
create policy lc_order_items_client_select on public.lc_order_items for select to authenticated
  using (client_id = (select public.lc_user_client_id()));

-- ---------------------------------------------------------------------------
-- Order submission (the only write path for clients)
-- ---------------------------------------------------------------------------
--
-- p_items: array of objects with operation, lc_ad_account_id,
-- destination_lc_ad_account_id, new_account, amount, currency, detail,
-- billing_entity_id. client_id always comes from the caller's profile, never
-- from the payload; the composite foreign keys reject ids of other clients.

create or replace function public.lc_submit_order(p_items jsonb, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid := public.lc_user_client_id();
  v_order_id  uuid;
  v_item      jsonb;
begin
  if v_client_id is null then
    raise exception 'not an lc_client' using errcode = '42501';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'an order needs at least one line' using errcode = '22023';
  end if;

  if jsonb_array_length(p_items) > 50 then
    raise exception 'an order accepts at most 50 lines' using errcode = '22023';
  end if;

  insert into public.lc_orders (client_id, created_by, notes)
  values (v_client_id, auth.uid(), nullif(trim(p_notes), ''))
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    insert into public.lc_order_items (
      order_id, client_id, operation, lc_ad_account_id, destination_lc_ad_account_id,
      new_account, amount, currency, detail, billing_entity_id
    ) values (
      v_order_id,
      v_client_id,
      v_item ->> 'operation',
      nullif(v_item ->> 'lc_ad_account_id', '')::uuid,
      nullif(v_item ->> 'destination_lc_ad_account_id', '')::uuid,
      case when jsonb_typeof(v_item -> 'new_account') = 'object' then v_item -> 'new_account' end,
      (v_item ->> 'amount')::numeric,
      upper(v_item ->> 'currency'),
      nullif(trim(v_item ->> 'detail'), ''),
      (v_item ->> 'billing_entity_id')::uuid
    );
  end loop;

  -- Archived accounts and billing entities stay readable for history but
  -- cannot receive new orders.
  if exists (
    select 1
    from public.lc_order_items i
    left join public.lc_ad_accounts a on a.id = i.lc_ad_account_id
    left join public.lc_ad_accounts d on d.id = i.destination_lc_ad_account_id
    join public.lc_billing_entities b on b.id = i.billing_entity_id
    where i.order_id = v_order_id
      and (a.archived_at is not null or d.archived_at is not null or b.archived_at is not null)
  ) then
    raise exception 'archived account or billing entity' using errcode = '22023';
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.lc_submit_order(jsonb, text) from public, anon;
grant execute on function public.lc_submit_order(jsonb, text) to authenticated;
