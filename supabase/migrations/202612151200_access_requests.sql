-- ครูกด "ขอเข้าใช้" แล้วแอดมินอนุมัติคลิกเดียว (แทนการต้องรู้อีเมลล่วงหน้า)
create table if not exists public.cr_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  status text not null default 'pending' check (status in ('pending','rejected')),
  created_at timestamptz not null default now()
);
alter table public.cr_requests enable row level security;
drop policy if exists cr_requests_admin on public.cr_requests;
create policy cr_requests_admin on public.cr_requests for select to authenticated using (cr_is_admin());
revoke all on public.cr_requests from anon;
grant select on public.cr_requests to authenticated;

-- สถานะของคนที่เข้าระบบ Google แล้ว: เป็นครู / รออนุมัติ / ถูกปฏิเสธ / ยังไม่ได้ขอ
create or replace function public.cr_my_status() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); me json; rq cr_requests;
begin
  if uid is null then return null; end if;
  me := cr_me();
  if me is not null then return json_build_object('teacher', me); end if;
  select * into rq from cr_requests where user_id = uid;
  return json_build_object('teacher', null, 'request', case when found then rq.status else null end,
    'email', (select email from auth.users where id = uid));
end $$;

create or replace function public.cr_request_access() returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text; nm text;
begin
  if uid is null then raise exception 'AUTH'; end if;
  if exists(select 1 from cr_teachers where id = uid) then return 'teacher'; end if;
  select lower(email), coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', '') into em, nm from auth.users where id = uid;
  insert into cr_requests(user_id, email, name, status) values (uid, em, nm, 'pending')
    on conflict (user_id) do update set status = 'pending', created_at = now();
  return 'pending';
end $$;

create or replace function public.cr_approve(p_user uuid) returns json
language plpgsql security definer set search_path = public as $$
declare rq cr_requests; t cr_teachers;
begin
  if not cr_is_admin() then raise exception 'สำหรับแอดมินเท่านั้น'; end if;
  select * into rq from cr_requests where user_id = p_user;
  if not found then raise exception 'ไม่พบคำขอนี้'; end if;
  insert into cr_teachers(id, email, name) values (rq.user_id, rq.email, rq.name)
    on conflict (id) do update set active = true returning * into t;
  delete from cr_requests where user_id = p_user;
  return row_to_json(t);
end $$;

create or replace function public.cr_reject(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not cr_is_admin() then raise exception 'สำหรับแอดมินเท่านั้น'; end if;
  update cr_requests set status = 'rejected' where user_id = p_user;
end $$;

-- จำนวนคำขอที่รออนุมัติ (ตัวเลขอย่างเดียว ใช้ทำป้ายแจ้งเตือนในหน้าทางลัด)
create or replace function public.cr_pending_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from cr_requests where status = 'pending'
$$;

revoke all on function public.cr_my_status(), public.cr_request_access(), public.cr_approve(uuid), public.cr_reject(uuid) from public, anon;
grant execute on function public.cr_my_status(), public.cr_request_access(), public.cr_approve(uuid), public.cr_reject(uuid) to authenticated;
revoke all on function public.cr_pending_count() from public;
grant execute on function public.cr_pending_count() to anon, authenticated;
