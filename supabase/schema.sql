-- =============================================================================
-- Convite de casamento — esquema para Supabase (PostgreSQL 15+)
-- Instalação inicial do backend (execute em um projeto vazio).
--
-- Princípios:
--  * Convidados (anônimos) nunca leem dados pessoais de outros convidados.
--  * Escritas públicas passam por funções (RPC) que validam prazo, tamanho e
--    duplicidade no SERVIDOR — o frontend é apenas uma conveniência.
--  * Somente os dois noivos (tabela admins) acessam o painel (RLS).
--  * Pagamentos: o status "paid" só pode ser definido por Edge Function com
--    service_role (webhook do provedor), nunca pelo navegador.
-- =============================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Normalização de nomes (sem acentos, minúsculas, espaços únicos) — imutável
create or replace function public.name_key(t text)
returns text language sql immutable parallel safe as $$
  select btrim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))), '\s+', ' ', 'g'))
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- -----------------------------------------------------------------------------
-- Administradores (as contas dos noivos no Supabase Auth)
-- -----------------------------------------------------------------------------
create table if not exists public.admins (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at   timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- -----------------------------------------------------------------------------
-- Configurações do evento (prazo do RSVP etc.)
-- -----------------------------------------------------------------------------
create table if not exists public.event_settings (
  id               boolean primary key default true check (id), -- linha única
  rsvp_closes_at   timestamptz not null default '2027-02-05 00:00:00-03',
  expected_guests  int not null default 100,
  max_family       int not null default 10
);
insert into public.event_settings (id) values (true) on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Convidados previstos (cadastro dos noivos)
-- -----------------------------------------------------------------------------
create table if not exists public.guests (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 100),
  name_key    text generated always as (public.name_key(name)) stored unique,
  type        text not null default 'individual' check (type in ('individual', 'family')),
  members     text[] not null default '{}' check (cardinality(members) <= 30),
  seats       int not null default 1 check (seats between 1 and 30),
  contact     text check (char_length(contact) <= 120),
  notes       text check (char_length(notes) <= 500),
  invite_code text unique, -- reservado para o método de validação a definir
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger guests_touch before update on public.guests for each row execute function public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Confirmações de presença
-- -----------------------------------------------------------------------------
create table if not exists public.rsvps (
  id              uuid primary key default gen_random_uuid(),
  guest_id        uuid references public.guests(id) on delete set null,
  name            text not null check (char_length(btrim(name)) between 3 and 100),
  name_key        text generated always as (public.name_key(name)) stored unique, -- impede duplicidade
  attendance      text not null check (attendance in ('yes', 'no')),
  type            text not null default 'individual' check (type in ('individual', 'family')),
  members         text[] not null default '{}' check (cardinality(members) <= 30),
  party_size      int not null check (party_size between 0 and 31),
  contact         text check (char_length(contact) <= 120),
  message         text check (char_length(message) <= 500),
  consent_at      timestamptz not null,
  edit_token_hash text not null, -- permite ao convidado editar a própria resposta
  source          text not null default 'site',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger rsvps_touch before update on public.rsvps for each row execute function public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Presentes e seleções
-- -----------------------------------------------------------------------------
create table if not exists public.gifts (
  id          text primary key default gen_random_uuid()::text,
  name        text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 240),
  type        text not null check (type in ('physical', 'symbolic')),
  category    text check (char_length(category) <= 40),
  price       numeric(10, 2) not null check (price > 0 and price <= 100000),
  quantity    int check (quantity is null or quantity between 1 and 999),
  image_path  text check (image_path ~ '^(assets/|https://)'),
  icon        text not null default 'i-gift' check (icon ~ '^i-[a-z-]+$'),
  active      boolean not null default true,
  sort_order  int not null default 100,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint physical_needs_quantity check (type = 'symbolic' or quantity is not null)
);
create trigger gifts_touch before update on public.gifts for each row execute function public.touch_updated_at();

create table if not exists public.gift_selections (
  id                uuid primary key default gen_random_uuid(),
  gift_id           text not null references public.gifts(id) on delete restrict,
  kind              text not null check (kind in ('reservation', 'contribution')),
  quantity          int not null check (quantity between 1 and 10),
  amount            numeric(10, 2) not null check (amount >= 0),
  guest_name        text not null check (char_length(btrim(guest_name)) between 3 and 100),
  message           text check (char_length(message) <= 500),
  status            text not null check (status in ('reserved', 'pending_payment', 'paid', 'received_manual', 'cancelled')),
  payment_reference text,
  cancel_token_hash text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists gift_selections_gift on public.gift_selections(gift_id) where status <> 'cancelled';
create trigger gift_selections_touch before update on public.gift_selections for each row execute function public.touch_updated_at();

-- Disponibilidade pública (somente agregados — nenhum dado pessoal)
create or replace view public.gift_catalog with (security_invoker = false) as
  select g.id, g.name, g.description, g.type, g.category, g.price, g.quantity, g.image_path, g.icon, g.sort_order,
         coalesce(sum(s.quantity) filter (where s.status <> 'cancelled'), 0)::int as held
  from public.gifts g
  left join public.gift_selections s on s.gift_id = g.id
  where g.active
  group by g.id;

-- -----------------------------------------------------------------------------
-- RPCs públicas (validação no servidor)
-- -----------------------------------------------------------------------------
create or replace function public.submit_rsvp(
  p_name text, p_attendance text, p_type text, p_members text[], p_contact text, p_message text, p_consent boolean
) returns table (rsvp_id uuid, edit_token text, receipt jsonb)
language plpgsql security definer set search_path = public, extensions as $$
declare
  cfg public.event_settings;
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_members text[];
  v_id uuid;
begin
  select * into cfg from public.event_settings where id;
  if cfg.id is null or now() >= cfg.rsvp_closes_at then raise exception 'rsvp_closed' using errcode = 'P0001'; end if;
  if p_type not in ('individual','family') or p_attendance not in ('yes','no') or p_type is null or p_attendance is null then raise exception 'invalid_response'; end if;
  if not coalesce(p_consent, false) then raise exception 'consent_required' using errcode = 'P0001'; end if;
  v_members := case when p_type = 'family' and p_attendance = 'yes'
    then (select coalesce(array_agg(distinct btrim(m)), '{}') from unnest(p_members) m where char_length(btrim(m)) between 2 and 100 and public.name_key(m) <> public.name_key(p_name))
    else '{}' end;
  if p_type = 'family' and p_attendance = 'yes' and cardinality(v_members)=0 then raise exception 'members_required'; end if;
  if cardinality(v_members) > cfg.max_family then raise exception 'too_many_members' using errcode = 'P0001'; end if;
  insert into public.rsvps (name, attendance, type, members, party_size, contact, message, consent_at, edit_token_hash)
  values (btrim(p_name), p_attendance, case when p_attendance = 'yes' then p_type else 'individual' end, v_members,
          case when p_attendance = 'yes' then 1 + cardinality(v_members) else 0 end,
          nullif(btrim(p_contact), ''), nullif(btrim(p_message), ''), now(), extensions.crypt(v_token, extensions.gen_salt('bf')))
  returning id into v_id;
  return query select v_id, v_token, to_jsonb(r)-'edit_token_hash' from public.rsvps r where r.id=v_id;
exception when unique_violation then
  raise exception 'duplicate_name' using errcode = 'P0001';
end $$;

create or replace function public.select_gift(p_gift_id text, p_guest_name text, p_quantity int, p_message text)
returns table (selection_id uuid, cancel_token text, selection_status text, receipt jsonb)
language plpgsql security definer set search_path = public, extensions as $$
declare
  g public.gifts;
  v_held int;
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_status text;
  v_id uuid;
begin
  -- Bloqueia a linha do presente: duas pessoas não reservam a última unidade ao mesmo tempo.
  select * into g from public.gifts where id = p_gift_id and active for update;
  if not found then raise exception 'gift_unavailable' using errcode = 'P0001'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 10 then raise exception 'invalid_quantity' using errcode = 'P0001'; end if;
  select coalesce(sum(gs.quantity), 0) into v_held from public.gift_selections gs where gs.gift_id = g.id and gs.status <> 'cancelled';
  if g.quantity is not null and v_held + p_quantity > g.quantity then raise exception 'gift_unavailable' using errcode = 'P0001'; end if;
  v_status := case when g.type = 'symbolic' then 'pending_payment' else 'reserved' end;
  insert into public.gift_selections (gift_id, kind, quantity, amount, guest_name, message, status, cancel_token_hash)
  values (g.id, case when g.type = 'symbolic' then 'contribution' else 'reservation' end, p_quantity, g.price * p_quantity,
          btrim(p_guest_name), nullif(btrim(p_message), ''), v_status, extensions.crypt(v_token, extensions.gen_salt('bf')))
  returning id into v_id;
  return query select v_id, v_token, v_status, (to_jsonb(s)-'cancel_token_hash') || jsonb_build_object('gift_name',g.name) from public.gift_selections s where s.id=v_id;
end $$;

create or replace function public.cancel_selection(p_id uuid, p_token text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  update public.gift_selections gs set status = 'cancelled'
  where gs.id = p_id and length(p_token)=48 and gs.status in ('reserved', 'pending_payment') and gs.cancel_token_hash = extensions.crypt(p_token, gs.cancel_token_hash);
  return found;
end $$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.admins          enable row level security;
alter table public.event_settings  enable row level security;
alter table public.guests          enable row level security;
alter table public.rsvps           enable row level security;
alter table public.gifts           enable row level security;
alter table public.gift_selections enable row level security;

create policy admins_self   on public.admins          for select using (user_id = auth.uid());
create policy settings_read on public.event_settings  for select using (true);
create policy settings_admin on public.event_settings for update using (public.is_admin()) with check (public.is_admin());
create policy guests_admin  on public.guests          for all using (public.is_admin()) with check (public.is_admin());
create policy rsvps_admin   on public.rsvps           for all using (public.is_admin()) with check (public.is_admin());
create policy gifts_admin   on public.gifts           for all using (public.is_admin()) with check (public.is_admin());
-- Noivos podem conciliar manualmente, mas nunca marcar 'paid' (exclusivo do webhook com service_role).
create policy selections_admin_read   on public.gift_selections for select using (public.is_admin());
create policy selections_admin_update on public.gift_selections for update using (public.is_admin()) with check (public.is_admin() and status <> 'paid');

-- Acesso anônimo: apenas catálogo agregado e RPCs.
revoke all on public.guests, public.rsvps, public.gift_selections, public.admins from anon;
grant select on public.gift_catalog, public.event_settings to anon, authenticated;
grant execute on function public.submit_rsvp(text, text, text, text[], text, text, boolean) to anon, authenticated;
grant execute on function public.select_gift(text, text, int, text) to anon, authenticated;
grant execute on function public.cancel_selection(uuid, text) to anon, authenticated;


-- Consulta privada por token de capacidade. Nunca retorna hashes ou dados de outros convidados.
create or replace function public.get_own_rsvp(p_id uuid, p_token text)
returns setof jsonb language sql security definer set search_path = public, extensions as $$
  select to_jsonb(r) - 'edit_token_hash' from public.rsvps r
  where r.id=p_id and length(p_token)=48 and r.edit_token_hash=extensions.crypt(p_token,r.edit_token_hash)
$$;
create or replace function public.update_own_rsvp(p_id uuid,p_token text,p_name text,p_attendance text,p_type text,p_members text[],p_contact text,p_message text,p_consent boolean)
returns setof jsonb language plpgsql security definer set search_path = public, extensions as $$
declare cfg public.event_settings; v_members text[]; v_row public.rsvps;
begin
  select * into cfg from public.event_settings where id;
  if cfg.id is null or now() >= cfg.rsvp_closes_at then raise exception 'rsvp_closed'; end if;
  if not coalesce(p_consent,false) then raise exception 'consent_required'; end if;
  if p_attendance is null or p_attendance not in ('yes','no') or p_type is null or p_type not in ('individual','family') then raise exception 'invalid_response'; end if;
  v_members := case when p_type='family' and p_attendance='yes' then
    (select coalesce(array_agg(distinct btrim(m)), '{}') from unnest(p_members) m where char_length(btrim(m)) between 2 and 100 and public.name_key(m)<>public.name_key(p_name)) else '{}' end;
  if cardinality(v_members)>cfg.max_family or (p_type='family' and p_attendance='yes' and cardinality(v_members)=0) then raise exception 'invalid_members'; end if;
  update public.rsvps r set name=btrim(p_name), attendance=p_attendance, type=case when p_attendance='yes' then p_type else 'individual' end,
    members=v_members,party_size=case when p_attendance='yes' then 1+cardinality(v_members) else 0 end,
    contact=nullif(btrim(p_contact),''),message=nullif(btrim(p_message),''),consent_at=now()
    where r.id=p_id and length(p_token)=48 and r.edit_token_hash=extensions.crypt(p_token,r.edit_token_hash)
    returning * into v_row;
  if not found then raise exception 'not_authorized'; end if;
  return next to_jsonb(v_row)-'edit_token_hash';
exception when unique_violation then raise exception 'duplicate_name';
end $$;
create or replace function public.get_own_selection(p_id uuid,p_token text)
returns setof jsonb language sql security definer set search_path = public, extensions as $$
  select (to_jsonb(s)-'cancel_token_hash') || jsonb_build_object('gift_name',g.name)
  from public.gift_selections s join public.gifts g on g.id=s.gift_id
  where s.id=p_id and length(p_token)=48 and s.cancel_token_hash=extensions.crypt(p_token,s.cancel_token_hash)
$$;
-- Restringe privilégios explícitos e elimina EXECUTE público implícito.
revoke all on public.admins,public.guests,public.rsvps,public.gifts,public.gift_selections,public.event_settings from public, anon, authenticated;
revoke all on public.gift_catalog from public, anon, authenticated;
grant select on public.admins to authenticated;
grant select,insert,update,delete on public.guests,public.gifts to authenticated;
grant select,delete on public.rsvps to authenticated;
grant update(guest_id) on public.rsvps to authenticated;
grant select on public.gift_selections to authenticated;
grant update(status) on public.gift_selections to authenticated;
grant select on public.gift_catalog,public.event_settings to anon,authenticated;
revoke execute on function public.submit_rsvp(text,text,text,text[],text,text,boolean),public.select_gift(text,text,int,text),public.cancel_selection(uuid,text),public.get_own_rsvp(uuid,text),public.update_own_rsvp(uuid,text,text,text,text,text[],text,text,boolean),public.get_own_selection(uuid,text) from public;
grant execute on function public.submit_rsvp(text,text,text,text[],text,text,boolean),public.select_gift(text,text,int,text),public.cancel_selection(uuid,text),public.get_own_rsvp(uuid,text),public.update_own_rsvp(uuid,text,text,text,text,text[],text,text,boolean),public.get_own_selection(uuid,text) to anon,authenticated;
-- Só permite transições financeiras manuais coerentes e mantém histórico.
create or replace function public.validate_selection_transition() returns trigger language plpgsql set search_path=public as $$
begin
 if new.status=old.status then return new; end if;
 if old.status in ('reserved','pending_payment') and new.status='cancelled' then return new; end if;
 if old.kind='contribution' and ((old.status='pending_payment' and new.status='received_manual') or (old.status='received_manual' and new.status='pending_payment')) then return new; end if;
 raise exception 'invalid_status_transition';
end $$;
create trigger selection_transition before update of status on public.gift_selections for each row execute function public.validate_selection_transition();
-- Bloqueia redução de estoque abaixo de reservas existentes.
create or replace function public.validate_gift_inventory() returns trigger language plpgsql set search_path=public as $$
begin
 if new.quantity is not null and new.quantity < (select coalesce(sum(quantity),0) from public.gift_selections where gift_id=new.id and status<>'cancelled') then raise exception 'quantity_below_reserved'; end if;
 return new;
end $$;
create trigger gift_inventory before update of quantity on public.gifts for each row execute function public.validate_gift_inventory();
