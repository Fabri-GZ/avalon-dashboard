-- Avalon One, Línea de Crédito (phase 1): what the order form needs.
--
-- Spec: odd/tasks/avalon-one-lc-phase1.md (S7, S9, S10).
--
--   * "Eliminar BM" is a request stored on the order line. Nothing is deleted:
--     lc_ad_accounts and its business_manager_id stay as they are.
--   * A client can bill to a new entity by sending its data with the line.
--     lc_submit_order() is still the only write path for clients.
--   * The line currency comes from the account, never from the payload.
--   * Sections for lc_client: its own and settings, nothing else.

alter table public.lc_order_items
  add column remove_business_manager boolean not null default false;

alter table public.lc_order_items
  add constraint lc_order_items_remove_business_manager_check
  check (not remove_business_manager or operation <> 'alta_y_carga');

-- Clients can create these rows now, so the name needs an upper bound.
alter table public.lc_billing_entities
  add constraint lc_billing_entities_legal_name_length_check
  check (length(legal_name) <= 200);

insert into public.section_permissions (role, section_key)
values ('lc_client', 'linea_credito'), ('lc_client', 'settings')
on conflict do nothing;

-- p_items: array of objects with operation, lc_ad_account_id,
-- destination_lc_ad_account_id, new_account, amount, detail,
-- remove_business_manager, and either billing_entity_id (a saved entity) or
-- billing_entity {legal_name, cuit, vat_condition}. When the client already has
-- that CUIT, the saved entity is used and stays unchanged.
create or replace function public.lc_submit_order(p_items jsonb, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id         uuid := public.lc_user_client_id();
  v_order_id          uuid;
  v_item              jsonb;
  v_account_id        uuid;
  v_destination_id    uuid;
  v_currency          text;
  v_billing_entity_id uuid;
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
    v_account_id := nullif(v_item ->> 'lc_ad_account_id', '')::uuid;
    v_destination_id := nullif(v_item ->> 'destination_lc_ad_account_id', '')::uuid;

    if v_item ->> 'operation' = 'alta_y_carga' then
      v_currency := upper(v_item -> 'new_account' ->> 'currency');
    else
      select a.currency into v_currency
      from public.lc_ad_accounts a
      where a.id = v_account_id and a.client_id = v_client_id;

      if v_currency is null then
        raise exception 'unknown account' using errcode = '22023';
      end if;
    end if;

    if v_destination_id is not null and not exists (
      select 1
      from public.lc_ad_accounts a
      where a.id = v_destination_id and a.client_id = v_client_id and a.currency = v_currency
    ) then
      raise exception 'both accounts must belong to the client and share the same currency'
        using errcode = '22023';
    end if;

    v_billing_entity_id := nullif(v_item ->> 'billing_entity_id', '')::uuid;

    if v_billing_entity_id is null and jsonb_typeof(v_item -> 'billing_entity') = 'object' then
      insert into public.lc_billing_entities (client_id, cuit, legal_name, vat_condition)
      values (
        v_client_id,
        v_item -> 'billing_entity' ->> 'cuit',
        trim(v_item -> 'billing_entity' ->> 'legal_name'),
        v_item -> 'billing_entity' ->> 'vat_condition'
      )
      on conflict (client_id, cuit) do nothing;

      select b.id into v_billing_entity_id
      from public.lc_billing_entities b
      where b.client_id = v_client_id and b.cuit = v_item -> 'billing_entity' ->> 'cuit';
    end if;

    insert into public.lc_order_items (
      order_id, client_id, operation, lc_ad_account_id, destination_lc_ad_account_id,
      new_account, amount, currency, detail, billing_entity_id, remove_business_manager
    ) values (
      v_order_id,
      v_client_id,
      v_item ->> 'operation',
      v_account_id,
      v_destination_id,
      case when jsonb_typeof(v_item -> 'new_account') = 'object' then v_item -> 'new_account' end,
      (v_item ->> 'amount')::numeric,
      v_currency,
      nullif(trim(v_item ->> 'detail'), ''),
      v_billing_entity_id,
      coalesce((v_item ->> 'remove_business_manager')::boolean, false)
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
