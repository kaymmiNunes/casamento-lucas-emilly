-- Execute uma vez APÓS schema.sql. Não execute novamente schema.sql em banco ativo.
begin;
alter table public.rsvps add column if not exists phone text;
alter table public.rsvps add column if not exists email text;
alter table public.rsvps add column if not exists adult_count int check (adult_count between 0 and 31);
alter table public.rsvps add column if not exists child_count int check (child_count between 0 and 30);
create table if not exists public.wedding_wall (
 id uuid primary key default gen_random_uuid(), name text not null check(length(btrim(name)) between 3 and 100),
 email text check(length(email)<=120), message text not null check(length(btrim(message)) between 3 and 1000),
 status text not null default 'pending' check(status in ('pending','approved','hidden')), consent_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table if not exists public.wedding_orders (
 id uuid primary key default gen_random_uuid(), name text not null check(length(btrim(name)) between 3 and 100), phone text not null,
 email text check(length(email)<=120), message text check(length(message)<=500), items jsonb not null,
 total numeric(12,2) not null check(total>0), method text not null check(method in ('request','online')),
 status text not null default 'requested' check(status in ('requested','pending','approved','refunded','cancelled','rejected','charged_back')),
 token_hash text not null, preference_id text unique, checkout_url text, payment_id text unique, provider_updated_at timestamptz,
 consent_at timestamptz not null default now(), created_at timestamptz not null default now()
);
alter table public.wedding_wall enable row level security;
alter table public.wedding_orders enable row level security;
create policy wall_admin on public.wedding_wall for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy order_admin_read on public.wedding_orders for select to authenticated using(public.is_admin());
revoke all on public.wedding_wall,public.wedding_orders from anon,authenticated;
grant select,delete on public.wedding_wall to authenticated;
grant update(status) on public.wedding_wall to authenticated;
-- Não expõe hash, URL de checkout ou dados de capacidade nem ao painel.
grant select(id,name,phone,email,message,items,total,method,status,created_at) on public.wedding_orders to authenticated;
grant all on public.wedding_orders,public.wedding_wall to service_role;
create or replace function public.submit_rsvp_v8(p_name text,p_attendance text,p_adults text[],p_children text[],p_phone text,p_email text,p_message text,p_consent boolean)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare a text[]:=coalesce(p_adults,'{}'); c text[]:=coalesce(p_children,'{}'); m text[]; r record; n int;
begin
 if p_name is null or length(btrim(p_name)) not between 3 and 100 or p_phone is null or regexp_replace(p_phone,'[^0-9]','','g') !~ '^(55)?[0-9]{10,11}$' or length(p_phone)>30 or length(coalesce(p_email,''))>120 or length(coalesce(p_message,''))>500 then raise exception 'invalid_contact'; end if;
 if p_attendance='no' then a:='{}';c:='{}';end if;
 m:=a||c;n:=cardinality(m);
 if exists(select 1 from unnest(m) x where x is null or length(btrim(x)) not between 2 and 100 or public.name_key(x)=public.name_key(p_name)) or (select count(distinct public.name_key(x)) from unnest(m) x)<>n then raise exception 'invalid_members';end if;
 select * into r from public.submit_rsvp(p_name,p_attendance,case when n>0 then 'family' else 'individual' end,m,p_phone,p_message,p_consent);
 update public.rsvps set phone=p_phone,email=nullif(btrim(p_email),''),adult_count=case when p_attendance='yes' then 1+cardinality(a) else 0 end,child_count=cardinality(c) where id=r.rsvp_id;
 return jsonb_build_object('id',r.rsvp_id,'partySize',case when p_attendance='yes' then n+1 else 0 end);
end $$;
create or replace function public.submit_wall_v8(p_name text,p_email text,p_message text,p_consent boolean)
returns boolean language plpgsql security definer set search_path=public as $$
begin if not coalesce(p_consent,false) then raise exception 'consent_required';end if;
 insert into public.wedding_wall(name,email,message) values(btrim(p_name),nullif(btrim(p_email),''),btrim(p_message));return true;end $$;
create or replace function public.public_wall_v8() returns table(name text,message text) language sql stable security definer set search_path=public as $$
 select w.name,w.message from public.wedding_wall w where status='approved' order by created_at desc limit 100 $$;
-- Pedido é solicitação, não garantia de reserva física. Valores sempre vêm da tabela gifts.
create or replace function public.create_order_v8(p_items jsonb,p_name text,p_phone text,p_email text,p_message text,p_method text,p_consent boolean)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare item jsonb; g public.gifts; q int; snapshots jsonb:='[]'; amount numeric:=0; ids text[]:='{}'; t text:=encode(extensions.gen_random_bytes(32),'hex'); oid uuid;
begin
 if not coalesce(p_consent,false) or p_method is null or p_method not in ('request','online') or p_name is null or length(btrim(p_name)) not between 3 and 100 or p_phone is null or length(p_phone)>30 or regexp_replace(p_phone,'[^0-9]','','g') !~ '^(55)?[0-9]{10,11}$' or length(coalesce(p_email,''))>120 or length(coalesce(p_message,''))>500 then raise exception 'invalid_order'; end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'invalid_cart';end if;
 for item in select value from jsonb_array_elements(p_items) loop
  q:=(item->>'quantity')::int;
  if q is null or q not between 1 and 10 or item->>'id' is null or (item->>'id')=any(ids) then raise exception 'invalid_quantity';end if;
  select * into g from public.gifts where id=item->>'id' and active;
  if not found or (g.quantity is not null and q>g.quantity) or (p_method='online' and g.type<>'symbolic') then raise exception 'gift_unavailable';end if;
  ids:=array_append(ids,g.id); amount:=amount+g.price*q;
  snapshots:=snapshots||jsonb_build_array(jsonb_build_object('id',g.id,'name',g.name,'quantity',q,'price',g.price,'type',g.type));
 end loop;
 if amount>100000 then raise exception 'amount_limit';end if;
 insert into public.wedding_orders(name,phone,email,message,items,total,method,status,token_hash) values(btrim(p_name),p_phone,nullif(btrim(p_email),''),p_message,snapshots,amount,p_method,case when p_method='online' then 'pending' else 'requested' end,encode(extensions.digest(t,'sha256'),'hex')) returning id into oid;
 return jsonb_build_object('id',oid,'token',t,'total',amount);
end $$;
create or replace function public.order_status_v8(p_id uuid,p_token text) returns jsonb language sql stable security definer set search_path=public,extensions as $$
 select jsonb_build_object('status',status,'total',total) from public.wedding_orders where id=p_id and token_hash=encode(extensions.digest(p_token,'sha256'),'hex') $$;
revoke all on function public.submit_rsvp_v8(text,text,text[],text[],text,text,text,boolean),public.submit_wall_v8(text,text,text,boolean),public.public_wall_v8(),public.create_order_v8(jsonb,text,text,text,text,text,boolean),public.order_status_v8(uuid,text) from public;
grant execute on function public.submit_rsvp_v8(text,text,text[],text[],text,text,text,boolean),public.submit_wall_v8(text,text,text,boolean),public.public_wall_v8(),public.create_order_v8(jsonb,text,text,text,text,text,boolean),public.order_status_v8(uuid,text) to anon,authenticated;
commit;
