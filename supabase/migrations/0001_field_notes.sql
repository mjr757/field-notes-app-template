-- Field Notes: the whole database.
-- Schema `private` is for the owner only. The public page can do one thing: open a link through schema `share`.
-- Customers are described, never named, so no table has a place for a company name.
-- Change it by adding a new numbered file, never by editing this one once it has been applied.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'portfolio_reader') then create role portfolio_reader nologin; end if; -- the public page
  if not exists (select 1 from pg_roles where rolname = 'private_reader') then create role private_reader nologin; end if; -- read-only
  if not exists (select 1 from pg_roles where rolname = 'app') then create role app nologin; end if; -- the private app
end $$;
set check_function_bodies = off;

CREATE SCHEMA private;

CREATE SCHEMA share;

CREATE FUNCTION private.app_state(p_today date) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
select jsonb_build_object(
  'profile', (select to_jsonb(p) - 'id' from private.profile p),
  'roles', (select coalesce(jsonb_agg(to_jsonb(r) order by r.start_date desc), '[]') from private.role r),
  'accomplishments', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'role_id', a.role_id, 'journal_entry_id', a.journal_entry_id, 'opportunity_id', a.opportunity_id, 'title', coalesce(a.title, left(a.private_text, 80)),
      'happened_on', a.happened_on, 'date_is_approximate', a.date_is_approximate, 'situation', a.situation, 'action', a.action,
      'result', a.result, 'metric', a.metric, 'skills', a.skills, 'private_text', a.private_text,
      'in_portfolio', a.in_portfolio, 'in_resume', a.in_resume, 'starred', a.starred, 'position', a.position, 'short', a.short, 'by_year', a.by_year, 'flag_text', a.flag_text, 'updated_at', a.updated_at)
      order by (select r.start_date from private.role r where r.id = a.role_id) desc, a.position, a.created_at desc), '[]') from private.accomplishment a),
  'people', (select coalesce(jsonb_agg(to_jsonb(p) order by lower(p.name)), '[]') from private.person p),
  'praise', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'quote', k.quote, 'from_name', k.from_name, 'from_role', k.from_role,
      'permission', k.permission, 'accomplishment_id', k.accomplishment_id, 'updated_at', k.updated_at) order by k.created_at desc), '[]') from private.kudos k),
  'done', (select coalesce(jsonb_agg(jsonb_build_object('journal_entry_id', d.journal_entry_id, 'line', d.line)), '[]') from private.loose_end_done d),
  'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'entry_date', j.entry_date, 'raw_text', j.raw_text,
      'hidden_at', j.hidden_at) order by j.entry_date desc, j.created_at desc), '[]') from private.journal_entry j),
  'deals', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'product', array_to_string(o.products, ', '), 'size', o.net_acv_usd, 'type', o.deal_type, 'years', o.contract_years, 'annual', o.annual_usd, 'uplift', o.uplift_pct, 'outcome', o.outcome,
      'start', o.start_date, 'learned', o.learned, 'ask_again_on', o.ask_again_on, 'went_quiet', o.went_quiet, 'lost_reason', o.lost_reason, 'updated_at', o.updated_at,
      'steps', (select coalesce(jsonb_agg(jsonb_build_object('stage', case when e.stage = 'closed' then o.outcome else e.stage end, 'on', e.occurred_on)
        order by e.occurred_on, s.sort), '[]') from private.stage_event e join private.stage s on s.key = e.stage where e.opportunity_id = o.id))
      order by o.name), '[]') from private.opportunity o where not o.is_past),
  'past', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'product', array_to_string(o.products, ', '), 'size', o.net_acv_usd, 'on', o.close_date,
      'learned', o.learned, 'pov', o.ran_pov, 'type', o.deal_type, 'years', o.contract_years, 'annual', o.annual_usd, 'uplift', o.uplift_pct, 'updated_at', o.updated_at) order by o.close_date desc nulls last, o.net_acv_usd desc, o.name), '[]') from private.opportunity o where o.is_past and o.outcome = 'won'),
  'lost', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'product', array_to_string(o.products, ', '), 'on', o.close_date,
      'lost_reason', o.lost_reason, 'learned', o.learned, 'pov', o.ran_pov, 'updated_at', o.updated_at) order by o.close_date desc, o.name), '[]') from private.opportunity o where o.is_past and o.outcome = 'lost'),
  'targets', (select coalesce(jsonb_agg(jsonb_build_object('year', extract(year from q.start_date)::int, 'target', q.target_usd) order by q.start_date), '[]') from private.quota_period q),
  'uplifts', (select coalesce(jsonb_agg(jsonb_build_object('year', u.year, 'years', u.contract_years, 'pct', u.pct) order by u.year, u.contract_years), '[]') from private.uplift_rate u),
  'audiences', (select coalesce(jsonb_agg(to_jsonb(u) order by u.sort, u.name), '[]') from private.audience u),
  'criteria', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'criterion', c.criterion, 'question', c.question, 'gap', c.gap, 'uses_deals', c.uses_deals,
      'rating', c.self_rating, 'sort', c.sort, 'updated_at', c.updated_at,
      'evidence', (select coalesce(jsonb_agg(v.accomplishment_id), '[]') from private.promo_evidence v where v.criterion_id = c.id)) order by c.sort, c.criterion), '[]') from private.promo_criterion c),
  'links', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'audience', l.audience, 'created_at', l.created_at, 'expires_at', l.expires_at,
      'events', (select coalesce(jsonb_agg(jsonb_build_object('kind', v.kind, 'at', v.at) order by v.at desc), '[]') from private.link_event v where v.link_id = l.id)) order by l.created_at desc), '[]') from private.share_link l where l.revoked_at is null and l.expires_at > now()),
  'needed', (select coalesce(jsonb_agg(to_jsonb(v) order by v.area, v.start_date desc, v.sort), '[]') from private.v_completeness v),
  'reminder', (select jsonb_build_object('enabled', m.enabled, 'last_sent_on', m.last_sent_on, 'last_error', m.last_error) from private.reminder m),
  'backup', jsonb_build_object(
    'last_ok', (select max(ran_at) from private.backup_run where ok),
    'last_error', (select b.error from private.backup_run b order by b.ran_at desc limit 1))
)
$$;

CREATE FUNCTION private.changed_since(p_day date, p_zone text) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  with t as (select p_day::timestamp at time zone p_zone as since)
  select exists (select 1 from private.journal_entry j, t where j.entry_date >= p_day or j.created_at >= since)
    or exists (select 1 from private.accomplishment a, t where a.updated_at >= since)
    or exists (select 1 from private.opportunity o, t where o.updated_at >= since)
    or exists (select 1 from private.stage_event e, t where e.created_at >= since)
    or exists (select 1 from private.person p, t where p.updated_at >= since)
    or exists (select 1 from private.kudos k, t where k.updated_at >= since)
$$;

CREATE FUNCTION private.clear_ended_links() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$ delete from private.share_link where revoked_at is not null or expires_at <= now() $$;

CREATE FUNCTION private.end_link(p_id uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$ delete from private.share_link where id = p_id $$;

CREATE FUNCTION private.follow_company() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if not exists (select 1 from private.role r where lower(trim(r.company)) = lower(trim(old.company))) then
    update private.person_place x set company = new.company where lower(trim(x.company)) = lower(trim(old.company))
      and not exists (select 1 from private.person_place y where y.person_id = x.person_id and y.id <> x.id and lower(trim(y.company)) = lower(trim(new.company)));
  end if;
  return null;
end $$;

CREATE FUNCTION private.protect_note_text() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if new.raw_text is distinct from old.raw_text then
    raise exception 'The original text of a note cannot be changed';
  end if;
  return new;
end $$;

CREATE FUNCTION private.purge_note(p_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  delete from private.journal_entry where id = p_id and hidden_at is not null;
  return found;
end $$;

CREATE FUNCTION private.touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin new.updated_at := clock_timestamp(); return new; end $$;

CREATE FUNCTION share.note_link(p_token_hash text, p_kind text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into private.link_event (link_id, kind)
  select l.id, p_kind from private.share_link l
  where l.token_hash = p_token_hash and l.revoked_at is null and l.expires_at > now() and p_kind in ('open','download')
    and not exists (select 1 from private.link_event v where v.link_id = l.id and v.kind = p_kind and v.at > now() - interval '10 seconds')
    and (select count(*) from private.link_event v where v.link_id = l.id) < 1000
$$;

CREATE FUNCTION share.open_link(p_token_hash text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select l.snapshot from private.share_link l
  where l.token_hash = p_token_hash and l.revoked_at is null and l.expires_at > now()
$$;

CREATE TABLE private.accomplishment (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    role_id uuid NOT NULL,
    opportunity_id uuid,
    journal_entry_id uuid,
    happened_on date,
    private_text text,
    metric text,
    skills text[] DEFAULT '{}'::text[] NOT NULL,
    title text,
    situation text,
    action text,
    result text,
    date_is_approximate boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    in_portfolio boolean DEFAULT false NOT NULL,
    in_resume boolean DEFAULT true NOT NULL,
    starred boolean DEFAULT false NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    short text,
    by_year jsonb DEFAULT '[]'::jsonb NOT NULL,
    flag_text text,
    CONSTRAINT accomplishment_by_year_check CHECK ((jsonb_typeof(by_year) = 'array'::text)),
    CONSTRAINT accomplishment_has_words CHECK (((title IS NOT NULL) OR (private_text IS NOT NULL)))
);

CREATE TABLE private.accomplishment_person (
    accomplishment_id uuid NOT NULL,
    person_id uuid NOT NULL
);

CREATE TABLE private.audience (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    pitch text,
    strengths text[] DEFAULT '{}'::text[] NOT NULL,
    sort integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE private.backup_run (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ran_at timestamp with time zone DEFAULT now() NOT NULL,
    ok boolean NOT NULL,
    object_key text,
    bytes integer,
    row_count integer,
    error text
);

CREATE TABLE private.customer_detail (
    name text NOT NULL,
    industry text NOT NULL,
    fortune smallint,
    revenue text,
    CONSTRAINT customer_detail_fortune_check CHECK ((fortune = ANY (ARRAY[100, 500]))),
    CONSTRAINT customer_detail_industry_check CHECK ((TRIM(BOTH FROM industry) <> ''::text)),
    CONSTRAINT customer_detail_name_check CHECK (((name = lower(TRIM(BOTH FROM name))) AND (name <> ''::text))),
    CONSTRAINT customer_detail_revenue_check CHECK ((revenue = ANY (ARRAY['Under $1B'::text, '$1B to $10B'::text, '$10B to $50B'::text, 'Over $50B'::text])))
);

COMMENT ON TABLE private.customer_detail IS 'Industry and size for a customer on the portfolio''s customer list. Keyed by the customer''s description on a deal, in lower case. There is no field for a company name anywhere in this database.';

COMMENT ON COLUMN private.customer_detail.fortune IS '100 or 500. Null when they are on neither list. A Fortune 100 customer also counts as Fortune 500.';

COMMENT ON COLUMN private.customer_detail.revenue IS 'A range of the last reported yearly revenue. Null when they report none.';

CREATE TABLE private.deal_type (
    key text NOT NULL,
    label text NOT NULL
);

CREATE TABLE private.journal_entry (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entry_date date NOT NULL,
    raw_text text NOT NULL,
    summary text,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    source text DEFAULT 'chat'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    hidden_at timestamp with time zone
);

CREATE TABLE private.journal_opportunity (
    journal_entry_id uuid NOT NULL,
    opportunity_id uuid NOT NULL
);

CREATE TABLE private.kudos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    from_name text NOT NULL,
    from_role text,
    quote text NOT NULL,
    permission text DEFAULT 'not_asked'::text NOT NULL,
    accomplishment_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT kudos_permission_check CHECK ((permission = ANY (ARRAY['not_asked'::text, 'asked'::text, 'agreed'::text, 'declined'::text])))
);

CREATE TABLE private.link_event (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    link_id uuid NOT NULL,
    kind text NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT link_event_kind_check CHECK ((kind = ANY (ARRAY['open'::text, 'download'::text])))
);

CREATE TABLE private.loose_end_done (
    journal_entry_id uuid NOT NULL,
    line text NOT NULL,
    done_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE private.opportunity (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    role_id uuid NOT NULL,
    name text NOT NULL,
    products text[] DEFAULT '{}'::text[] NOT NULL,
    deal_type text,
    net_acv_usd numeric,
    outcome text DEFAULT 'open'::text NOT NULL,
    close_date date,
    learned text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_past boolean DEFAULT false NOT NULL,
    ask_again_on date,
    went_quiet boolean DEFAULT false NOT NULL,
    start_date date,
    lost_reason text,
    ran_pov boolean,
    contract_years smallint,
    annual_usd numeric,
    uplift_pct numeric(4,1),
    CONSTRAINT closed_deals_have_a_date CHECK (((outcome = 'open'::text) OR (close_date IS NOT NULL) OR is_past)),
    CONSTRAINT only_a_loss_goes_quiet CHECK (((NOT went_quiet) OR (outcome = 'lost'::text))),
    CONSTRAINT only_a_loss_has_a_reason CHECK (((lost_reason IS NULL) OR (outcome = 'lost'::text))),
    CONSTRAINT only_a_past_deal_answers_pov CHECK (((ran_pov IS NULL) OR is_past)),
    CONSTRAINT opportunity_annual_usd_check CHECK ((annual_usd >= (0)::numeric)),
    CONSTRAINT opportunity_contract_years_check CHECK (((contract_years >= 1) AND (contract_years <= 10))),
    CONSTRAINT opportunity_lost_reason_check CHECK (((length(TRIM(BOTH FROM lost_reason)) >= 1) AND (length(TRIM(BOTH FROM lost_reason)) <= 60))),
    CONSTRAINT opportunity_outcome_check CHECK ((outcome = ANY (ARRAY['open'::text, 'won'::text, 'lost'::text]))),
    CONSTRAINT opportunity_uplift_pct_check CHECK (((uplift_pct >= (0)::numeric) AND (uplift_pct <= (200)::numeric))),
    CONSTRAINT past_deals_are_closed CHECK (((NOT is_past) OR (outcome = 'won'::text) OR ((outcome = 'lost'::text) AND (close_date IS NOT NULL)))),
    CONSTRAINT starts_before_it_closes CHECK ((start_date <= close_date)),
    CONSTRAINT tracked_deals_have_a_type CHECK (((deal_type IS NOT NULL) OR is_past)),
    CONSTRAINT uplift_adds_up CHECK (((uplift_pct IS NULL) OR (net_acv_usd = round((annual_usd * ((1)::numeric + (uplift_pct / (100)::numeric))))))),
    CONSTRAINT uplift_has_an_annual_amount CHECK (((annual_usd IS NULL) = (uplift_pct IS NULL))),
    CONSTRAINT uplift_needs_a_multi_year_win CHECK (((uplift_pct IS NULL) OR ((outcome = 'won'::text) AND (contract_years IS NOT NULL) AND (contract_years >= 2) AND (close_date IS NOT NULL))))
);

COMMENT ON COLUMN private.opportunity.name IS 'A description of the customer, such as "Regional bank". Never a company name.';

COMMENT ON COLUMN private.opportunity.deal_type IS 'New customer, expansion, renewal or cross-sell. Null on a past deal until the owner says. A renewal stays out of the average deal size, and still counts in totals and win rates.';

COMMENT ON COLUMN private.opportunity.is_past IS 'A deal from before the owner tracked them. A win counts in yearly totals once it has a close date. From RATES_FROM (src/deals/logic.ts), wins and losses count in win rates. It has no steps, so it never counts in average times.';

COMMENT ON COLUMN private.opportunity.ran_pov IS 'Past deals only: whether there was a POV. Null until the owner says. The result comes from the outcome, never typed.';

COMMENT ON COLUMN private.opportunity.contract_years IS 'Contract length in years. Null until the owner says. Not used in any total.';

COMMENT ON COLUMN private.opportunity.annual_usd IS 'One year of a multi-year win, before uplift. Null when no uplift has been settled.';

COMMENT ON COLUMN private.opportunity.uplift_pct IS 'The percentage this deal got, kept even if the rates change later. Null means not settled: net_acv_usd is the amount as typed. 0 means the owner said it has none.';

CREATE TABLE private.opportunity_person (
    opportunity_id uuid NOT NULL,
    person_id uuid NOT NULL
);

CREATE TABLE private.person (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    relationship text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    left_off boolean DEFAULT false NOT NULL
);

COMMENT ON COLUMN private.person.relationship IS 'What was typed before a company was chosen. It becomes the starting job title.';

CREATE TABLE private.person_place (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    person_id uuid NOT NULL,
    company text NOT NULL,
    title text,
    from_year smallint,
    to_year smallint,
    still boolean DEFAULT false NOT NULL,
    CONSTRAINT person_place_check CHECK ((to_year >= from_year)),
    CONSTRAINT person_place_check1 CHECK ((NOT (still AND (to_year IS NOT NULL)))),
    CONSTRAINT person_place_company_check CHECK ((TRIM(BOTH FROM company) <> ''::text)),
    CONSTRAINT person_place_from_year_check CHECK (((from_year >= 1950) AND (from_year <= 2100))),
    CONSTRAINT person_place_to_year_check CHECK (((to_year >= 1950) AND (to_year <= 2100)))
);

CREATE TABLE private.profile (
    id boolean DEFAULT true NOT NULL,
    name text,
    tagline text,
    next_role text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    location text,
    email text,
    linkedin text,
    education text,
    portfolio jsonb,
    CONSTRAINT portfolio_is_an_object CHECK (((portfolio IS NULL) OR (jsonb_typeof(portfolio) = 'object'::text))),
    CONSTRAINT profile_id_check CHECK (id)
);

CREATE TABLE private.promo_criterion (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    target_title text NOT NULL,
    criterion text NOT NULL,
    sort integer DEFAULT 0 NOT NULL,
    self_rating integer,
    question text,
    gap text,
    uses_deals boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT promo_criterion_self_rating_check CHECK (((self_rating >= 1) AND (self_rating <= 5)))
);

CREATE TABLE private.promo_evidence (
    criterion_id uuid NOT NULL,
    accomplishment_id uuid NOT NULL,
    argument text
);

CREATE TABLE private.quota_period (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    label text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    scope text DEFAULT 'individual'::text NOT NULL,
    target_usd numeric NOT NULL,
    CONSTRAINT quota_period_check CHECK ((end_date > start_date)),
    CONSTRAINT quota_period_scope_check CHECK ((scope = ANY (ARRAY['individual'::text, 'pooled'::text]))),
    CONSTRAINT quota_period_target_usd_check CHECK ((target_usd > (0)::numeric))
);

CREATE TABLE private.reminder (
    id boolean DEFAULT true NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    last_sent_on date,
    last_error text,
    days smallint[] DEFAULT '{1,2,3,4,5}'::smallint[] NOT NULL,
    CONSTRAINT reminder_days_check CHECK ((((cardinality(days) >= 1) AND (cardinality(days) <= 7)) AND (days <@ '{0,1,2,3,4,5,6}'::smallint[]))),
    CONSTRAINT reminder_id_check CHECK (id)
);

CREATE TABLE private.resume_original (
    id boolean DEFAULT true NOT NULL,
    body text NOT NULL,
    saved_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT resume_original_body_check CHECK (((length(body) >= 1) AND (length(body) <= 60000))),
    CONSTRAINT resume_original_id_check CHECK (id)
);

CREATE TABLE private.role (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company text NOT NULL,
    title text NOT NULL,
    start_date date NOT NULL,
    end_date date,
    summary text,
    scope text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    grew text,
    CONSTRAINT role_check CHECK (((end_date IS NULL) OR (end_date >= start_date)))
);

CREATE TABLE private.share_link (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    audience text NOT NULL,
    snapshot jsonb NOT NULL,
    token_hash text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '30 days'::interval) NOT NULL,
    revoked_at timestamp with time zone
);

CREATE TABLE private.stage (
    key text NOT NULL,
    label text NOT NULL,
    sort integer NOT NULL
);

CREATE TABLE private.stage_event (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    opportunity_id uuid NOT NULL,
    stage text NOT NULL,
    occurred_on date NOT NULL,
    date_is_approximate boolean DEFAULT false NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE private.time_off (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    kind text NOT NULL,
    label text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT time_off_check CHECK (((end_date >= start_date) AND ((end_date - start_date) <= 366))),
    CONSTRAINT time_off_kind_check CHECK ((kind = ANY (ARRAY['vacation'::text, 'holiday'::text, 'day_off'::text, 'other'::text]))),
    CONSTRAINT time_off_label_check CHECK ((length(label) <= 60))
);

CREATE TABLE private.uplift_rate (
    year integer NOT NULL,
    contract_years smallint NOT NULL,
    pct numeric(4,1) NOT NULL,
    CONSTRAINT uplift_rate_contract_years_check CHECK (((contract_years >= 2) AND (contract_years <= 10))),
    CONSTRAINT uplift_rate_pct_check CHECK (((pct >= (0)::numeric) AND (pct <= (200)::numeric))),
    CONSTRAINT uplift_rate_year_check CHECK (((year >= 1990) AND (year <= 2100)))
);

COMMENT ON TABLE private.uplift_rate IS 'Extra quota credit by comp plan year and contract length. A year with no row has no rate yet, and nothing is assumed from another year.';

CREATE VIEW private.v_completeness AS
SELECT
    NULL::text AS area,
    NULL::uuid AS role_id,
    NULL::text AS label,
    NULL::date AS start_date,
    NULL::integer AS sort,
    NULL::text AS item,
    NULL::integer AS have,
    NULL::integer AS need,
    NULL::boolean AS done;

CREATE VIEW private.v_opportunity_funnel AS
SELECT
    NULL::uuid AS id,
    NULL::text AS name,
    NULL::text AS deal_type,
    NULL::text AS outcome,
    NULL::numeric AS net_acv_usd,
    NULL::date AS close_date,
    NULL::bigint AS demos,
    NULL::boolean AS had_demo,
    NULL::boolean AS advanced_past_first_demo,
    NULL::boolean AS had_pov,
    NULL::date AS first_touch,
    NULL::integer AS cycle_days;

CREATE VIEW private.v_kpis WITH (security_invoker='true') AS
 SELECT (EXTRACT(year FROM COALESCE(close_date, CURRENT_DATE)))::integer AS year,
    count(*) FILTER (WHERE (outcome = 'won'::text)) AS won,
    count(*) FILTER (WHERE (outcome <> 'open'::text)) AS closed,
    count(*) FILTER (WHERE (had_demo AND (advanced_past_first_demo OR (outcome = 'won'::text)))) AS past_first_demo,
    count(*) FILTER (WHERE (had_demo AND (advanced_past_first_demo OR (outcome <> 'open'::text)))) AS first_demo_decided,
    count(*) FILTER (WHERE (had_pov AND (outcome = 'won'::text))) AS pov_won,
    count(*) FILTER (WHERE (had_pov AND (outcome <> 'open'::text))) AS pov_closed,
    round(avg(cycle_days) FILTER (WHERE (outcome = 'won'::text))) AS avg_won_cycle_days
   FROM ( SELECT v_opportunity_funnel.close_date,
            v_opportunity_funnel.outcome,
            v_opportunity_funnel.had_demo,
            v_opportunity_funnel.advanced_past_first_demo,
            v_opportunity_funnel.had_pov,
            v_opportunity_funnel.cycle_days
           FROM private.v_opportunity_funnel
        UNION ALL
         SELECT opportunity.close_date,
            opportunity.outcome,
            false,
            false,
            false,
            NULL::integer AS int4
           FROM private.opportunity
          WHERE (opportunity.is_past AND (opportunity.close_date >= '2026-01-01'::date))) d
  GROUP BY ((EXTRACT(year FROM COALESCE(close_date, CURRENT_DATE)))::integer);

CREATE VIEW private.v_quota AS
SELECT
    NULL::text AS label,
    NULL::text AS scope,
    NULL::numeric AS target_usd,
    NULL::numeric AS computed_usd,
    NULL::numeric AS attainment_pct;

-- Lookups and starting rows.
INSERT INTO private.audience VALUES
	('60000000-0000-4000-8000-000000000001', 'Hiring manager', NULL, '{}', 1, now()),
	('60000000-0000-4000-8000-000000000002', 'Team leader role', NULL, '{}', 2, now()),
	('60000000-0000-4000-8000-000000000003', 'Startup', NULL, '{}', 3, now());
INSERT INTO private.deal_type VALUES
	('new_logo', 'New logo'),
	('expansion', 'Expansion'),
	('renewal', 'Renewal'),
	('cross_sell', 'Cross-sell');
INSERT INTO private.stage VALUES
	('first_meeting', 'First meeting', 10),
	('discovery', 'Discovery', 20),
	('demo', 'Demo', 30),
	('follow_up_demo', 'Follow-up demo', 40),
	('workshop', 'Workshop', 50),
	('value_assessment', 'Value assessment', 60),
	('pov_start', 'POV start', 70),
	('pov_end', 'POV end', 80),
	('closed', 'Closed', 100),
	('technical_validation', 'Technical validation complete', 95);

ALTER TABLE ONLY private.accomplishment_person
    ADD CONSTRAINT accomplishment_person_pkey PRIMARY KEY (accomplishment_id, person_id);

ALTER TABLE ONLY private.accomplishment
    ADD CONSTRAINT accomplishment_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.audience
    ADD CONSTRAINT audience_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.backup_run
    ADD CONSTRAINT backup_run_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.customer_detail
    ADD CONSTRAINT customer_detail_pkey PRIMARY KEY (name);

ALTER TABLE ONLY private.deal_type
    ADD CONSTRAINT deal_type_pkey PRIMARY KEY (key);

ALTER TABLE ONLY private.journal_entry
    ADD CONSTRAINT journal_entry_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.journal_opportunity
    ADD CONSTRAINT journal_opportunity_pkey PRIMARY KEY (journal_entry_id, opportunity_id);

ALTER TABLE ONLY private.kudos
    ADD CONSTRAINT kudos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.link_event
    ADD CONSTRAINT link_event_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.loose_end_done
    ADD CONSTRAINT loose_end_done_pkey PRIMARY KEY (journal_entry_id, line);

ALTER TABLE ONLY private.opportunity_person
    ADD CONSTRAINT opportunity_person_pkey PRIMARY KEY (opportunity_id, person_id);

ALTER TABLE ONLY private.opportunity
    ADD CONSTRAINT opportunity_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.person
    ADD CONSTRAINT person_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.person_place
    ADD CONSTRAINT person_place_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.profile
    ADD CONSTRAINT profile_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.promo_criterion
    ADD CONSTRAINT promo_criterion_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.promo_evidence
    ADD CONSTRAINT promo_evidence_pkey PRIMARY KEY (criterion_id, accomplishment_id);

ALTER TABLE ONLY private.quota_period
    ADD CONSTRAINT quota_period_label_key UNIQUE (label);

ALTER TABLE ONLY private.quota_period
    ADD CONSTRAINT quota_period_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.reminder
    ADD CONSTRAINT reminder_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.resume_original
    ADD CONSTRAINT resume_original_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.role
    ADD CONSTRAINT role_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.share_link
    ADD CONSTRAINT share_link_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.share_link
    ADD CONSTRAINT share_link_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY private.stage_event
    ADD CONSTRAINT stage_event_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.stage
    ADD CONSTRAINT stage_pkey PRIMARY KEY (key);

ALTER TABLE ONLY private.stage
    ADD CONSTRAINT stage_sort_key UNIQUE (sort);

ALTER TABLE ONLY private.time_off
    ADD CONSTRAINT time_off_holiday_overlap EXCLUDE USING gist (daterange(start_date, end_date, '[]'::text) WITH &&) WHERE ((kind = 'holiday'::text));

ALTER TABLE ONLY private.time_off
    ADD CONSTRAINT time_off_overlap EXCLUDE USING gist (daterange(start_date, end_date, '[]'::text) WITH &&) WHERE ((kind <> 'holiday'::text));

ALTER TABLE ONLY private.time_off
    ADD CONSTRAINT time_off_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.uplift_rate
    ADD CONSTRAINT uplift_rate_pkey PRIMARY KEY (year, contract_years);

CREATE INDEX accomplishment_journal_entry_id_idx ON private.accomplishment USING btree (journal_entry_id);

CREATE INDEX accomplishment_opportunity_id_idx ON private.accomplishment USING btree (opportunity_id);

CREATE INDEX accomplishment_person_person_id_idx ON private.accomplishment_person USING btree (person_id);

CREATE INDEX accomplishment_role_id_idx ON private.accomplishment USING btree (role_id);

CREATE INDEX backup_run_ran_at_idx ON private.backup_run USING btree (ran_at DESC);

CREATE INDEX journal_entry_entry_date_idx ON private.journal_entry USING btree (entry_date);

CREATE INDEX kudos_accomplishment_id_idx ON private.kudos USING btree (accomplishment_id);

CREATE INDEX link_event_link_id_at_idx ON private.link_event USING btree (link_id, at);

CREATE INDEX opportunity_person_person_id_idx ON private.opportunity_person USING btree (person_id);

CREATE INDEX opportunity_role_id_idx ON private.opportunity USING btree (role_id);

CREATE INDEX person_name ON private.person USING btree (lower(name));

CREATE UNIQUE INDEX person_place_once ON private.person_place USING btree (person_id, lower(TRIM(BOTH FROM company)));

CREATE INDEX promo_evidence_accomplishment_id_idx ON private.promo_evidence USING btree (accomplishment_id);

CREATE INDEX stage_event_opportunity_id_occurred_on_idx ON private.stage_event USING btree (opportunity_id, occurred_on);

CREATE OR REPLACE VIEW private.v_completeness WITH (security_invoker='true') AS
 SELECT 'role'::text AS area,
    r.id AS role_id,
    r.company AS label,
    r.start_date,
    1 AS sort,
    'Bullets (aim for 3)'::text AS item,
    (LEAST(count(a.id), (3)::bigint))::integer AS have,
    3 AS need,
    (count(a.id) >= 3) AS done
   FROM (private.role r
     LEFT JOIN private.accomplishment a ON ((a.role_id = r.id)))
  GROUP BY r.id
UNION ALL
 SELECT 'career'::text AS area,
    NULL::uuid AS role_id,
    'Career'::text AS label,
    NULL::date AS start_date,
    1 AS sort,
    'At least one role'::text AS item,
    (LEAST(( SELECT count(*) AS count
           FROM private.role), (1)::bigint))::integer AS have,
    1 AS need,
    (EXISTS ( SELECT 1
           FROM private.role)) AS done
UNION ALL
 SELECT 'career'::text AS area,
    NULL::uuid AS role_id,
    'Career'::text AS label,
    NULL::date AS start_date,
    2 AS sort,
    'Starred highlights (aim for 3)'::text AS item,
    (LEAST(( SELECT count(*) AS count
           FROM private.accomplishment
          WHERE accomplishment.starred), (3)::bigint))::integer AS have,
    3 AS need,
    ( SELECT (count(*) >= 3)
           FROM private.accomplishment
          WHERE accomplishment.starred) AS done
UNION ALL
 SELECT 'career'::text AS area,
    NULL::uuid AS role_id,
    'Career'::text AS label,
    NULL::date AS start_date,
    3 AS sort,
    'Your name and next goal'::text AS item,
    (( SELECT count(*) AS count
           FROM private.profile
          WHERE ((NULLIF(TRIM(BOTH FROM profile.name), ''::text) IS NOT NULL) AND (NULLIF(TRIM(BOTH FROM profile.next_role), ''::text) IS NOT NULL))))::integer AS have,
    1 AS need,
    (EXISTS ( SELECT 1
           FROM private.profile
          WHERE ((NULLIF(TRIM(BOTH FROM profile.name), ''::text) IS NOT NULL) AND (NULLIF(TRIM(BOTH FROM profile.next_role), ''::text) IS NOT NULL)))) AS done
UNION ALL
 SELECT 'notes'::text AS area,
    NULL::uuid AS role_id,
    'Journal'::text AS label,
    NULL::date AS start_date,
    1 AS sort,
    'Your first entry'::text AS item,
    (LEAST(( SELECT count(*) AS count
           FROM private.journal_entry
          WHERE (journal_entry.hidden_at IS NULL)), (1)::bigint))::integer AS have,
    1 AS need,
    (EXISTS ( SELECT 1
           FROM private.journal_entry
          WHERE (journal_entry.hidden_at IS NULL))) AS done;

CREATE OR REPLACE VIEW private.v_opportunity_funnel WITH (security_invoker='true') AS
 SELECT o.id,
    o.name,
    o.deal_type,
    o.outcome,
    o.net_acv_usd,
    o.close_date,
    count(e.id) FILTER (WHERE (e.stage = ANY (ARRAY['demo'::text, 'follow_up_demo'::text]))) AS demos,
    COALESCE(bool_or((e.stage = 'demo'::text)), false) AS had_demo,
    COALESCE(bool_or(((s.sort > 40) AND (s.key <> 'closed'::text))), false) AS advanced_past_first_demo,
    COALESCE(bool_or((e.stage = 'pov_start'::text)), false) AS had_pov,
    min(e.occurred_on) AS first_touch,
        CASE
            WHEN (count(e.id) > 1) THEN (o.close_date - COALESCE(o.start_date, min(e.occurred_on)))
            ELSE NULL::integer
        END AS cycle_days
   FROM ((private.opportunity o
     LEFT JOIN private.stage_event e ON ((e.opportunity_id = o.id)))
     LEFT JOIN private.stage s ON ((s.key = e.stage)))
  WHERE (NOT o.is_past)
  GROUP BY o.id;

CREATE OR REPLACE VIEW private.v_quota WITH (security_invoker='true') AS
 SELECT q.label,
    q.scope,
    q.target_usd,
    COALESCE(sum(o.net_acv_usd), (0)::numeric) AS computed_usd,
    round((((100)::numeric * COALESCE(sum(o.net_acv_usd), (0)::numeric)) / q.target_usd), 1) AS attainment_pct
   FROM (private.quota_period q
     LEFT JOIN private.opportunity o ON (((o.outcome = 'won'::text) AND ((o.close_date >= q.start_date) AND (o.close_date <= q.end_date)))))
  GROUP BY q.id;

CREATE TRIGGER follow_company AFTER UPDATE OF company ON private.role FOR EACH ROW WHEN ((old.company IS DISTINCT FROM new.company)) EXECUTE FUNCTION private.follow_company();

CREATE TRIGGER protect_note_text BEFORE UPDATE ON private.journal_entry FOR EACH ROW EXECUTE FUNCTION private.protect_note_text();

CREATE TRIGGER touch BEFORE UPDATE ON private.accomplishment FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.audience FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.kudos FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.opportunity FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.person FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.profile FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.promo_criterion FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.role FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TRIGGER touch BEFORE UPDATE ON private.time_off FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

ALTER TABLE ONLY private.accomplishment
    ADD CONSTRAINT accomplishment_journal_entry_id_fkey FOREIGN KEY (journal_entry_id) REFERENCES private.journal_entry(id) ON DELETE SET NULL;

ALTER TABLE ONLY private.accomplishment
    ADD CONSTRAINT accomplishment_opportunity_id_fkey FOREIGN KEY (opportunity_id) REFERENCES private.opportunity(id) ON DELETE SET NULL;

ALTER TABLE ONLY private.accomplishment_person
    ADD CONSTRAINT accomplishment_person_accomplishment_id_fkey FOREIGN KEY (accomplishment_id) REFERENCES private.accomplishment(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.accomplishment_person
    ADD CONSTRAINT accomplishment_person_person_id_fkey FOREIGN KEY (person_id) REFERENCES private.person(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.accomplishment
    ADD CONSTRAINT accomplishment_role_id_fkey FOREIGN KEY (role_id) REFERENCES private.role(id);

ALTER TABLE ONLY private.journal_opportunity
    ADD CONSTRAINT journal_opportunity_journal_entry_id_fkey FOREIGN KEY (journal_entry_id) REFERENCES private.journal_entry(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.journal_opportunity
    ADD CONSTRAINT journal_opportunity_opportunity_id_fkey FOREIGN KEY (opportunity_id) REFERENCES private.opportunity(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.kudos
    ADD CONSTRAINT kudos_accomplishment_id_fkey FOREIGN KEY (accomplishment_id) REFERENCES private.accomplishment(id) ON DELETE SET NULL;

ALTER TABLE ONLY private.link_event
    ADD CONSTRAINT link_event_link_id_fkey FOREIGN KEY (link_id) REFERENCES private.share_link(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.loose_end_done
    ADD CONSTRAINT loose_end_done_journal_entry_id_fkey FOREIGN KEY (journal_entry_id) REFERENCES private.journal_entry(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.opportunity
    ADD CONSTRAINT opportunity_deal_type_fkey FOREIGN KEY (deal_type) REFERENCES private.deal_type(key);

ALTER TABLE ONLY private.opportunity_person
    ADD CONSTRAINT opportunity_person_opportunity_id_fkey FOREIGN KEY (opportunity_id) REFERENCES private.opportunity(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.opportunity_person
    ADD CONSTRAINT opportunity_person_person_id_fkey FOREIGN KEY (person_id) REFERENCES private.person(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.opportunity
    ADD CONSTRAINT opportunity_role_id_fkey FOREIGN KEY (role_id) REFERENCES private.role(id);

ALTER TABLE ONLY private.person_place
    ADD CONSTRAINT person_place_person_id_fkey FOREIGN KEY (person_id) REFERENCES private.person(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.promo_evidence
    ADD CONSTRAINT promo_evidence_accomplishment_id_fkey FOREIGN KEY (accomplishment_id) REFERENCES private.accomplishment(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.promo_evidence
    ADD CONSTRAINT promo_evidence_criterion_id_fkey FOREIGN KEY (criterion_id) REFERENCES private.promo_criterion(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.stage_event
    ADD CONSTRAINT stage_event_opportunity_id_fkey FOREIGN KEY (opportunity_id) REFERENCES private.opportunity(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.stage_event
    ADD CONSTRAINT stage_event_stage_fkey FOREIGN KEY (stage) REFERENCES private.stage(key);

ALTER TABLE private.accomplishment ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.accomplishment_person ENABLE ROW LEVEL SECURITY;

CREATE POLICY app_add ON private.kudos FOR INSERT TO app WITH CHECK ((permission = ANY (ARRAY['not_asked'::text, 'asked'::text, 'agreed'::text, 'declined'::text])));

CREATE POLICY app_all ON private.accomplishment TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.accomplishment_person TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.audience TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.backup_run TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.customer_detail TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.deal_type TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.journal_entry TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.journal_opportunity TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.loose_end_done TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.opportunity TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.opportunity_person TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.person TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.person_place TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.profile TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.promo_criterion TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.promo_evidence TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.quota_period TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.reminder TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.resume_original TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.role TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.share_link TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.stage TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.stage_event TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.time_off TO app USING (true) WITH CHECK (true);

CREATE POLICY app_all ON private.uplift_rate TO app USING (true) WITH CHECK (true);

CREATE POLICY app_change ON private.kudos FOR UPDATE TO app USING (true) WITH CHECK ((permission = ANY (ARRAY['not_asked'::text, 'asked'::text, 'agreed'::text, 'declined'::text])));

CREATE POLICY app_delete ON private.kudos FOR DELETE TO app USING (true);

CREATE POLICY app_read ON private.kudos FOR SELECT TO app USING (true);

CREATE POLICY app_read ON private.link_event FOR SELECT TO app USING (true);

ALTER TABLE private.audience ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.backup_run ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.customer_detail ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.deal_type ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.journal_entry ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.journal_opportunity ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.kudos ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.link_event ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.loose_end_done ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.opportunity ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.opportunity_person ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.person ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.person_place ENABLE ROW LEVEL SECURITY;

CREATE POLICY private_reader_select ON private.accomplishment FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.accomplishment_person FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.audience FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.backup_run FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.deal_type FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.journal_entry FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.journal_opportunity FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.kudos FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.link_event FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.loose_end_done FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.opportunity FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.opportunity_person FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.person FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.person_place FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.profile FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.promo_criterion FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.promo_evidence FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.quota_period FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.reminder FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.resume_original FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.role FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.share_link FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.stage FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.stage_event FOR SELECT TO private_reader USING (true);

CREATE POLICY private_reader_select ON private.time_off FOR SELECT TO private_reader USING (true);

ALTER TABLE private.profile ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.promo_criterion ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.promo_evidence ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.quota_period ENABLE ROW LEVEL SECURITY;

CREATE POLICY reader ON private.customer_detail FOR SELECT TO private_reader USING (true);

CREATE POLICY reader ON private.uplift_rate FOR SELECT TO private_reader USING (true);

ALTER TABLE private.reminder ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.resume_original ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.role ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.share_link ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.stage ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.stage_event ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.time_off ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.uplift_rate ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA private TO private_reader;
GRANT USAGE ON SCHEMA private TO app;

GRANT USAGE ON SCHEMA share TO portfolio_reader;

REVOKE ALL ON FUNCTION private.app_state(p_today date) FROM PUBLIC;
GRANT ALL ON FUNCTION private.app_state(p_today date) TO app;

REVOKE ALL ON FUNCTION private.changed_since(p_day date, p_zone text) FROM PUBLIC;
GRANT ALL ON FUNCTION private.changed_since(p_day date, p_zone text) TO app;

REVOKE ALL ON FUNCTION private.clear_ended_links() FROM PUBLIC;
GRANT ALL ON FUNCTION private.clear_ended_links() TO app;

REVOKE ALL ON FUNCTION private.end_link(p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.end_link(p_id uuid) TO app;

REVOKE ALL ON FUNCTION private.follow_company() FROM PUBLIC;

REVOKE ALL ON FUNCTION private.protect_note_text() FROM PUBLIC;

REVOKE ALL ON FUNCTION private.purge_note(p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.purge_note(p_id uuid) TO app;

REVOKE ALL ON FUNCTION private.touch_updated_at() FROM PUBLIC;

REVOKE ALL ON FUNCTION share.note_link(p_token_hash text, p_kind text) FROM PUBLIC;
GRANT ALL ON FUNCTION share.note_link(p_token_hash text, p_kind text) TO portfolio_reader;

REVOKE ALL ON FUNCTION share.open_link(p_token_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION share.open_link(p_token_hash text) TO portfolio_reader;

GRANT SELECT ON TABLE private.accomplishment TO private_reader;
GRANT SELECT,DELETE ON TABLE private.accomplishment TO app;

GRANT INSERT(id) ON TABLE private.accomplishment TO app;

GRANT INSERT(role_id),UPDATE(role_id) ON TABLE private.accomplishment TO app;

GRANT INSERT(opportunity_id),UPDATE(opportunity_id) ON TABLE private.accomplishment TO app;

GRANT INSERT(journal_entry_id) ON TABLE private.accomplishment TO app;

GRANT INSERT(happened_on),UPDATE(happened_on) ON TABLE private.accomplishment TO app;

GRANT INSERT(private_text),UPDATE(private_text) ON TABLE private.accomplishment TO app;

GRANT INSERT(metric),UPDATE(metric) ON TABLE private.accomplishment TO app;

GRANT INSERT(skills),UPDATE(skills) ON TABLE private.accomplishment TO app;

GRANT INSERT(title),UPDATE(title) ON TABLE private.accomplishment TO app;

GRANT INSERT(situation),UPDATE(situation) ON TABLE private.accomplishment TO app;

GRANT INSERT(action),UPDATE(action) ON TABLE private.accomplishment TO app;

GRANT INSERT(result),UPDATE(result) ON TABLE private.accomplishment TO app;

GRANT INSERT(date_is_approximate),UPDATE(date_is_approximate) ON TABLE private.accomplishment TO app;

GRANT INSERT(in_portfolio),UPDATE(in_portfolio) ON TABLE private.accomplishment TO app;

GRANT INSERT(in_resume),UPDATE(in_resume) ON TABLE private.accomplishment TO app;

GRANT INSERT(starred),UPDATE(starred) ON TABLE private.accomplishment TO app;

GRANT INSERT("position"),UPDATE("position") ON TABLE private.accomplishment TO app;

GRANT INSERT(short),UPDATE(short) ON TABLE private.accomplishment TO app;

GRANT INSERT(by_year),UPDATE(by_year) ON TABLE private.accomplishment TO app;

GRANT INSERT(flag_text),UPDATE(flag_text) ON TABLE private.accomplishment TO app;

GRANT SELECT,INSERT,DELETE ON TABLE private.accomplishment_person TO app;
GRANT SELECT ON TABLE private.accomplishment_person TO private_reader;

GRANT SELECT,DELETE ON TABLE private.audience TO app;
GRANT SELECT ON TABLE private.audience TO private_reader;

GRANT INSERT(id) ON TABLE private.audience TO app;

GRANT INSERT(name),UPDATE(name) ON TABLE private.audience TO app;

GRANT INSERT(pitch),UPDATE(pitch) ON TABLE private.audience TO app;

GRANT INSERT(strengths),UPDATE(strengths) ON TABLE private.audience TO app;

GRANT INSERT(sort) ON TABLE private.audience TO app;

GRANT SELECT ON TABLE private.backup_run TO private_reader;
GRANT SELECT ON TABLE private.backup_run TO app;

GRANT INSERT(ok) ON TABLE private.backup_run TO app;

GRANT INSERT(object_key) ON TABLE private.backup_run TO app;

GRANT INSERT(bytes) ON TABLE private.backup_run TO app;

GRANT INSERT(row_count) ON TABLE private.backup_run TO app;

GRANT INSERT(error) ON TABLE private.backup_run TO app;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE private.customer_detail TO app;
GRANT SELECT ON TABLE private.customer_detail TO private_reader;

GRANT SELECT ON TABLE private.deal_type TO private_reader;
GRANT SELECT ON TABLE private.deal_type TO app;

GRANT SELECT ON TABLE private.journal_entry TO private_reader;
GRANT SELECT ON TABLE private.journal_entry TO app;

GRANT INSERT(id) ON TABLE private.journal_entry TO app;

GRANT INSERT(entry_date) ON TABLE private.journal_entry TO app;

GRANT INSERT(raw_text) ON TABLE private.journal_entry TO app;

GRANT INSERT(source) ON TABLE private.journal_entry TO app;

GRANT UPDATE(hidden_at) ON TABLE private.journal_entry TO app;

GRANT SELECT ON TABLE private.journal_opportunity TO private_reader;
GRANT SELECT ON TABLE private.journal_opportunity TO app;

GRANT SELECT ON TABLE private.kudos TO private_reader;
GRANT SELECT,DELETE ON TABLE private.kudos TO app;

GRANT INSERT(id) ON TABLE private.kudos TO app;

GRANT INSERT(from_name),UPDATE(from_name) ON TABLE private.kudos TO app;

GRANT INSERT(from_role),UPDATE(from_role) ON TABLE private.kudos TO app;

GRANT INSERT(quote),UPDATE(quote) ON TABLE private.kudos TO app;

GRANT INSERT(permission),UPDATE(permission) ON TABLE private.kudos TO app;

GRANT INSERT(accomplishment_id),UPDATE(accomplishment_id) ON TABLE private.kudos TO app;

GRANT SELECT ON TABLE private.link_event TO app;
GRANT SELECT ON TABLE private.link_event TO private_reader;

GRANT SELECT,DELETE ON TABLE private.loose_end_done TO app;
GRANT SELECT ON TABLE private.loose_end_done TO private_reader;

GRANT INSERT(journal_entry_id) ON TABLE private.loose_end_done TO app;

GRANT INSERT(line) ON TABLE private.loose_end_done TO app;

GRANT SELECT ON TABLE private.opportunity TO private_reader;
GRANT SELECT,DELETE ON TABLE private.opportunity TO app;

GRANT INSERT(id) ON TABLE private.opportunity TO app;

GRANT INSERT(role_id) ON TABLE private.opportunity TO app;

GRANT INSERT(name),UPDATE(name) ON TABLE private.opportunity TO app;

GRANT INSERT(products),UPDATE(products) ON TABLE private.opportunity TO app;

GRANT INSERT(deal_type),UPDATE(deal_type) ON TABLE private.opportunity TO app;

GRANT INSERT(net_acv_usd),UPDATE(net_acv_usd) ON TABLE private.opportunity TO app;

GRANT INSERT(outcome),UPDATE(outcome) ON TABLE private.opportunity TO app;

GRANT INSERT(close_date),UPDATE(close_date) ON TABLE private.opportunity TO app;

GRANT INSERT(learned),UPDATE(learned) ON TABLE private.opportunity TO app;

GRANT INSERT(is_past) ON TABLE private.opportunity TO app;

GRANT UPDATE(ask_again_on) ON TABLE private.opportunity TO app;

GRANT UPDATE(went_quiet) ON TABLE private.opportunity TO app;

GRANT INSERT(start_date),UPDATE(start_date) ON TABLE private.opportunity TO app;

GRANT INSERT(lost_reason),UPDATE(lost_reason) ON TABLE private.opportunity TO app;

GRANT INSERT(ran_pov),UPDATE(ran_pov) ON TABLE private.opportunity TO app;

GRANT INSERT(contract_years),UPDATE(contract_years) ON TABLE private.opportunity TO app;

GRANT INSERT(annual_usd),UPDATE(annual_usd) ON TABLE private.opportunity TO app;

GRANT INSERT(uplift_pct),UPDATE(uplift_pct) ON TABLE private.opportunity TO app;

GRANT SELECT,INSERT,DELETE ON TABLE private.opportunity_person TO app;
GRANT SELECT ON TABLE private.opportunity_person TO private_reader;

GRANT SELECT,DELETE ON TABLE private.person TO app;
GRANT SELECT ON TABLE private.person TO private_reader;

GRANT INSERT(id) ON TABLE private.person TO app;

GRANT INSERT(name),UPDATE(name) ON TABLE private.person TO app;

GRANT INSERT(relationship),UPDATE(relationship) ON TABLE private.person TO app;

GRANT INSERT(left_off),UPDATE(left_off) ON TABLE private.person TO app;

GRANT SELECT,DELETE ON TABLE private.person_place TO app;
GRANT SELECT ON TABLE private.person_place TO private_reader;

GRANT INSERT(id) ON TABLE private.person_place TO app;

GRANT INSERT(person_id) ON TABLE private.person_place TO app;

GRANT INSERT(company),UPDATE(company) ON TABLE private.person_place TO app;

GRANT INSERT(title) ON TABLE private.person_place TO app;

GRANT INSERT(from_year) ON TABLE private.person_place TO app;

GRANT INSERT(to_year) ON TABLE private.person_place TO app;

GRANT INSERT(still) ON TABLE private.person_place TO app;

GRANT SELECT ON TABLE private.profile TO app;
GRANT SELECT ON TABLE private.profile TO private_reader;

GRANT INSERT(id) ON TABLE private.profile TO app;

GRANT INSERT(name),UPDATE(name) ON TABLE private.profile TO app;

GRANT INSERT(tagline),UPDATE(tagline) ON TABLE private.profile TO app;

GRANT INSERT(next_role),UPDATE(next_role) ON TABLE private.profile TO app;

GRANT INSERT(location),UPDATE(location) ON TABLE private.profile TO app;

GRANT INSERT(email),UPDATE(email) ON TABLE private.profile TO app;

GRANT INSERT(linkedin),UPDATE(linkedin) ON TABLE private.profile TO app;

GRANT INSERT(education),UPDATE(education) ON TABLE private.profile TO app;

GRANT INSERT(portfolio),UPDATE(portfolio) ON TABLE private.profile TO app;

GRANT SELECT ON TABLE private.promo_criterion TO private_reader;
GRANT SELECT,DELETE ON TABLE private.promo_criterion TO app;

GRANT INSERT(id) ON TABLE private.promo_criterion TO app;

GRANT INSERT(target_title) ON TABLE private.promo_criterion TO app;

GRANT INSERT(criterion),UPDATE(criterion) ON TABLE private.promo_criterion TO app;

GRANT INSERT(sort),UPDATE(sort) ON TABLE private.promo_criterion TO app;

GRANT INSERT(self_rating),UPDATE(self_rating) ON TABLE private.promo_criterion TO app;

GRANT INSERT(question),UPDATE(question) ON TABLE private.promo_criterion TO app;

GRANT INSERT(gap),UPDATE(gap) ON TABLE private.promo_criterion TO app;

GRANT INSERT(uses_deals),UPDATE(uses_deals) ON TABLE private.promo_criterion TO app;

GRANT SELECT ON TABLE private.promo_evidence TO private_reader;
GRANT SELECT,DELETE ON TABLE private.promo_evidence TO app;

GRANT INSERT(criterion_id) ON TABLE private.promo_evidence TO app;

GRANT INSERT(accomplishment_id) ON TABLE private.promo_evidence TO app;

GRANT SELECT ON TABLE private.quota_period TO private_reader;
GRANT SELECT ON TABLE private.quota_period TO app;

GRANT INSERT(label) ON TABLE private.quota_period TO app;

GRANT INSERT(start_date) ON TABLE private.quota_period TO app;

GRANT INSERT(end_date) ON TABLE private.quota_period TO app;

GRANT INSERT(target_usd),UPDATE(target_usd) ON TABLE private.quota_period TO app;

GRANT SELECT,INSERT,UPDATE ON TABLE private.reminder TO app;
GRANT SELECT ON TABLE private.reminder TO private_reader;

GRANT SELECT,DELETE ON TABLE private.resume_original TO app;
GRANT SELECT ON TABLE private.resume_original TO private_reader;

GRANT INSERT(id) ON TABLE private.resume_original TO app;

GRANT INSERT(body),UPDATE(body) ON TABLE private.resume_original TO app;

GRANT INSERT(saved_at),UPDATE(saved_at) ON TABLE private.resume_original TO app;

GRANT SELECT ON TABLE private.role TO private_reader;
GRANT SELECT,DELETE ON TABLE private.role TO app;

GRANT INSERT(id) ON TABLE private.role TO app;

GRANT INSERT(company),UPDATE(company) ON TABLE private.role TO app;

GRANT INSERT(title),UPDATE(title) ON TABLE private.role TO app;

GRANT INSERT(start_date),UPDATE(start_date) ON TABLE private.role TO app;

GRANT INSERT(end_date),UPDATE(end_date) ON TABLE private.role TO app;

GRANT INSERT(summary),UPDATE(summary) ON TABLE private.role TO app;

GRANT INSERT(scope),UPDATE(scope) ON TABLE private.role TO app;

GRANT INSERT(grew),UPDATE(grew) ON TABLE private.role TO app;

GRANT SELECT ON TABLE private.share_link TO private_reader;
GRANT SELECT ON TABLE private.share_link TO app;

GRANT INSERT(id) ON TABLE private.share_link TO app;

GRANT INSERT(audience) ON TABLE private.share_link TO app;

GRANT INSERT(snapshot) ON TABLE private.share_link TO app;

GRANT INSERT(token_hash) ON TABLE private.share_link TO app;

GRANT INSERT(expires_at) ON TABLE private.share_link TO app;

GRANT UPDATE(revoked_at) ON TABLE private.share_link TO app;

GRANT SELECT ON TABLE private.stage TO private_reader;
GRANT SELECT ON TABLE private.stage TO app;

GRANT SELECT ON TABLE private.stage_event TO private_reader;
GRANT SELECT,DELETE ON TABLE private.stage_event TO app;

GRANT INSERT(opportunity_id) ON TABLE private.stage_event TO app;

GRANT INSERT(stage) ON TABLE private.stage_event TO app;

GRANT INSERT(occurred_on) ON TABLE private.stage_event TO app;

GRANT SELECT,DELETE ON TABLE private.time_off TO app;
GRANT SELECT ON TABLE private.time_off TO private_reader;

GRANT INSERT(id) ON TABLE private.time_off TO app;

GRANT INSERT(start_date),UPDATE(start_date) ON TABLE private.time_off TO app;

GRANT INSERT(end_date),UPDATE(end_date) ON TABLE private.time_off TO app;

GRANT INSERT(kind),UPDATE(kind) ON TABLE private.time_off TO app;

GRANT INSERT(label),UPDATE(label) ON TABLE private.time_off TO app;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE private.uplift_rate TO app;
GRANT SELECT ON TABLE private.uplift_rate TO private_reader;

GRANT SELECT ON TABLE private.v_completeness TO private_reader;
GRANT SELECT ON TABLE private.v_completeness TO app;

GRANT SELECT ON TABLE private.v_opportunity_funnel TO app;
GRANT SELECT ON TABLE private.v_opportunity_funnel TO private_reader;

GRANT SELECT ON TABLE private.v_kpis TO app;
GRANT SELECT ON TABLE private.v_kpis TO private_reader;

GRANT SELECT ON TABLE private.v_quota TO app;
GRANT SELECT ON TABLE private.v_quota TO private_reader;
