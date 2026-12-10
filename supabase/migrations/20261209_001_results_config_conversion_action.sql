-- Google Ads accounts pick their primary and secondary conversions from the
-- account's conversion actions (resource names such as
-- `customers/1504940627/conversionActions/6856271468`), with an optional report
-- label per action. That shape uses `mode = 'conversion_action'`.
--
--   {"mode":"conversion_action",
--    "primaryIndicator":"customers/<cid>/conversionActions/<id>",
--    "secondaryIndicators":["customers/<cid>/conversionActions/<id>"],   -- optional, up to 3
--    "labels":{"customers/<cid>/conversionActions/<id>":"Consultas por WhatsApp"}}  -- optional
--
-- Only the CHECK widens: the Meta shape (`campaign_results`) is unchanged and
-- every existing row stays valid. No data is read or written.

alter table public.ad_accounts
  drop constraint ad_accounts_results_config_shape;

alter table public.ad_accounts
  add constraint ad_accounts_results_config_shape check (
    results_config is null
    or coalesce((
      jsonb_typeof(results_config) = 'object'
      and results_config ->> 'mode' in ('campaign_results', 'conversion_action')
      and jsonb_typeof(results_config -> 'primaryIndicator') = 'string'
      and length(results_config ->> 'primaryIndicator') > 0
      and (
        not results_config ? 'secondaryIndicators'
        or (
          jsonb_typeof(results_config -> 'secondaryIndicators') = 'array'
          and (
            results_config ->> 'mode' = 'campaign_results'
            or jsonb_array_length(results_config -> 'secondaryIndicators') <= 3
          )
        )
      )
      and (
        not results_config ? 'labels'
        or jsonb_typeof(results_config -> 'labels') = 'object'
      )
    ), false)
  );
