-- The launch waitlist existed in production before this migration was tracked.
create table if not exists public.launch_waitlist (
  email text primary key,
  created_at timestamptz not null default now(),
  consent_version text not null default 'launch-v1',
  marketing_consent boolean not null default false,
  marketing_consent_at timestamptz,
  marketing_consent_version text
);
alter table public.launch_waitlist enable row level security;

create schema if not exists private;
create table private.ecomail_queue (
  email text primary key,
  granted boolean not null,
  revision uuid not null default gen_random_uuid(),
  lease_until timestamptz not null default '-infinity'
);
create index on private.ecomail_queue (lease_until);
alter table private.ecomail_queue enable row level security;

create function private.ecomail_check_secret(p_secret text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_secret is null or not exists (
    select 1 from public.secrets where key = 'cron' and value = p_secret
  ) then raise exception 'forbidden' using errcode = '42501'; end if;
end;
$$;
revoke all on function private.ecomail_check_secret(text) from public, anon, authenticated;

create function private.ecomail_enqueue() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(new.email));
  v_granted boolean;
  v_old_granted boolean := false;
begin
  if tg_table_name = 'customers' then
    v_granted := new.consent_marketing_email_at is not null;
    if tg_op = 'UPDATE' then
      v_old_granted := old.consent_marketing_email_at is not null;
    end if;
  else
    v_granted := new.marketing_consent;
    if tg_op = 'UPDATE' then v_old_granted := old.marketing_consent; end if;
  end if;

  if tg_op = 'UPDATE' and lower(trim(old.email)) <> v_email and v_old_granted then
    insert into private.ecomail_queue (email, granted) values (lower(trim(old.email)), false)
    on conflict (email) do update set granted = false, revision = gen_random_uuid();
    v_old_granted := false;
  end if;

  if v_email <> '' and v_granted is distinct from v_old_granted then
    insert into private.ecomail_queue (email, granted) values (v_email, v_granted)
    on conflict (email) do update set granted = excluded.granted, revision = gen_random_uuid();
  end if;
  return new;
end;
$$;
revoke all on function private.ecomail_enqueue() from public, anon, authenticated;

create trigger ecomail_customer_consent after insert or update of email, consent_marketing_email_at
on public.customers for each row execute function private.ecomail_enqueue();
create trigger ecomail_waitlist_consent after insert or update of marketing_consent
on public.launch_waitlist for each row execute function private.ecomail_enqueue();

insert into private.ecomail_queue (email, granted)
select lower(trim(email)), true from public.customers
where consent_marketing_email_at is not null and trim(email) <> ''
union
select lower(trim(email)), true from public.launch_waitlist where marketing_consent
on conflict (email) do nothing;

create function public.ecomail_waitlist_signup(p_secret text, p_email text, p_marketing boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.ecomail_check_secret(p_secret);
  insert into public.launch_waitlist (email, marketing_consent, marketing_consent_at, marketing_consent_version)
  values (p_email, p_marketing, case when p_marketing then now() end,
    case when p_marketing then 'marketing-v1' end)
  on conflict (email) do update
  set marketing_consent = true, marketing_consent_at = now(), marketing_consent_version = 'marketing-v1'
  where excluded.marketing_consent and not launch_waitlist.marketing_consent;
end;
$$;

create function public.ecomail_claim(p_secret text, p_email text)
returns table (email text, granted boolean, revision uuid, lease_until timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.ecomail_check_secret(p_secret);
  return query
  update private.ecomail_queue q set lease_until = now() + interval '2 minutes'
  where q.email in (
    select j.email from private.ecomail_queue j
    where j.lease_until <= now() and (p_email is null or j.email = p_email)
    order by j.lease_until, j.email limit 10 for update skip locked
  )
  returning q.email, q.granted, q.revision, q.lease_until;
end;
$$;

create function public.ecomail_finish(p_secret text, p_email text, p_revision uuid, p_lease_until timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.ecomail_check_secret(p_secret);
  delete from private.ecomail_queue
  where email = p_email and revision = p_revision and lease_until = p_lease_until;
  update private.ecomail_queue set lease_until = '-infinity'
  where email = p_email and lease_until = p_lease_until;
end;
$$;

create function public.ecomail_revoke(p_secret text, p_email text, p_queue boolean, p_revision uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.ecomail_check_secret(p_secret);
  -- Lock local rows in the same order as consent changes before inspecting the queue.
  perform 1 from public.customers where email = p_email for update;
  perform 1 from public.launch_waitlist where email = p_email for update;
  if p_revision is not null and not exists (
    select 1 from private.ecomail_queue where email = p_email and revision = p_revision
  ) then return; end if;

  with revoked as (
    update public.customers set consent_marketing_email_at = null, updated_at = now()
    where email = p_email and consent_marketing_email_at is not null returning id
  )
  insert into public.consent_log (customer_id, kind, granted, source)
  select id, 'marketing_email', false, 'ecomail' from revoked;

  update public.launch_waitlist
  set marketing_consent = false, marketing_consent_at = null, marketing_consent_version = null
  where email = p_email and marketing_consent;

  if not p_queue then
    delete from private.ecomail_queue where email = p_email and lease_until <= now();
  end if;
end;
$$;

revoke all on function public.ecomail_waitlist_signup(text,text,boolean),
  public.ecomail_claim(text,text), public.ecomail_finish(text,text,uuid,timestamptz),
  public.ecomail_revoke(text,text,boolean,uuid) from public, anon, authenticated;
grant execute on function public.ecomail_waitlist_signup(text,text,boolean),
  public.ecomail_claim(text,text), public.ecomail_finish(text,text,uuid,timestamptz),
  public.ecomail_revoke(text,text,boolean,uuid) to anon;
