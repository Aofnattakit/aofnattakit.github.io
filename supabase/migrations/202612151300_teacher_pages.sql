-- หน้าทางลัดสำหรับนักเรียน ของครูแต่ละคน: aofnattakit.github.io/go/?t=<slug>
create table if not exists public.cr_pages (
  teacher_id uuid primary key references public.cr_teachers(id) on delete cascade,
  slug text unique not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,19}$'),
  title text not null default '',
  links jsonb not null default '[]'::jsonb,
  views int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.cr_pages enable row level security;
-- อ่าน/เขียนผ่านฟังก์ชันด้านล่างเท่านั้น
-- จองชื่อ kruaof ให้แอดมิน
insert into public.cr_pages(teacher_id, slug)
  select t.id, 'kruaof' from public.cr_teachers t where t.is_admin order by t.created_at limit 1
  on conflict do nothing;

-- ชื่อลิงก์เริ่มต้นจากอีเมล (ส่วนแรกก่อนจุด) ถ้าซ้ำเติมเลข
create or replace function public.cr_page_slug_(p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare b text; s text; n int := 1;
begin
  b := lower(regexp_replace(split_part(split_part(coalesce(p_email,''), '@', 1), '.', 1), '[^a-zA-Z0-9]', '', 'g'));
  if length(b) < 2 then b := 'kru' || b; end if;
  b := left(b, 16); s := b;
  while exists (select 1 from cr_pages where slug = s) loop n := n + 1; s := b || n; end loop;
  return s;
end $$;
revoke all on function public.cr_page_slug_(text) from public, anon, authenticated;

create or replace function public.cr_my_page() returns json
language plpgsql security definer set search_path = public as $$
declare t cr_teachers; p cr_pages;
begin
  if not cr_is_teacher() then raise exception 'AUTH'; end if;
  select * into t from cr_teachers where id = auth.uid();
  select * into p from cr_pages where teacher_id = t.id;
  if not found then
    insert into cr_pages(teacher_id, slug, title) values (t.id, cr_page_slug_(t.email), '') returning * into p;
  end if;
  return json_build_object('slug', p.slug, 'title', p.title, 'links', p.links, 'views', p.views, 'name', t.name);
end $$;

create or replace function public.cr_save_page(p_slug text, p_title text, p_links jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare s text := lower(trim(coalesce(p_slug,''))); l jsonb; clean jsonb := '[]'::jsonb; u text;
begin
  if not cr_is_teacher() then raise exception 'AUTH'; end if;
  if s !~ '^[a-z0-9][a-z0-9-]{1,19}$' then return json_build_object('error','ชื่อลิงก์ใช้ได้เฉพาะ a-z 0-9 และ - ยาว 2–20 ตัว'); end if;
  if s in ('kruaof','aof','admin','go','kru','sc','scoresnap','exam','bj1','school','teacher','student') and not cr_is_admin() then return json_build_object('error','ชื่อลิงก์ "'||s||'" สงวนไว้ ลองชื่ออื่นนะครับ'); end if;
  if exists (select 1 from cr_pages where slug = s and teacher_id <> auth.uid()) then return json_build_object('error','ชื่อลิงก์ "'||s||'" มีครูท่านอื่นใช้แล้ว'); end if;
  if jsonb_typeof(coalesce(p_links,'[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_links,'[]'::jsonb)) > 24 then return json_build_object('error','ใส่ปุ่มได้ไม่เกิน 24 ปุ่ม'); end if;
  for l in select * from jsonb_array_elements(coalesce(p_links,'[]'::jsonb)) loop
    u := trim(coalesce(l->>'url',''));
    if u !~* '^https?://[^\s<>"]+$' then return json_build_object('error','ลิงก์ต้องขึ้นต้นด้วย https:// : '||left(coalesce(l->>'name',''),40)); end if;
    clean := clean || jsonb_build_array(jsonb_build_object(
      'name', left(trim(coalesce(l->>'name','')), 40), 'sub', left(trim(coalesce(l->>'sub','')), 60),
      'emoji', left(coalesce(l->>'emoji','🔗'), 8), 'url', u,
      'color', case when l->>'color' in ('forest','gold','teal','indigo','sky','rose','orange','brown','plum') then l->>'color' else 'forest' end));
  end loop;
  insert into cr_pages(teacher_id, slug, title, links, updated_at) values (auth.uid(), s, left(trim(coalesce(p_title,'')),60), clean, now())
  on conflict (teacher_id) do update set slug = excluded.slug, title = excluded.title, links = excluded.links, updated_at = now();
  return cr_my_page();
end $$;

-- หน้านักเรียน (ไม่ต้องเข้าระบบ) ไม่มีข้อมูลนักเรียนใด ๆ
create or replace function public.cr_public_page(p_slug text) returns json
language plpgsql security definer set search_path = public as $$
declare p cr_pages; t cr_teachers; subs json;
begin
  select * into p from cr_pages where slug = lower(trim(coalesce(p_slug,'')));
  if not found then return json_build_object('error','notfound'); end if;
  select * into t from cr_teachers where id = p.teacher_id;
  if not t.active then return json_build_object('error','notfound'); end if;
  update cr_pages set views = views + 1 where teacher_id = p.teacher_id;
  select coalesce(json_agg(json_build_object('name', s.name, 'classes', s.classes) order by s.sort, s.name), '[]'::json) into subs
    from cr_subjects s where s.teacher_id = t.id and not s.archived;
  return json_build_object('name', t.name, 'school', t.school, 'title', p.title, 'links', p.links, 'subjects', subs);
end $$;

revoke all on function public.cr_my_page() from public, anon;
revoke all on function public.cr_save_page(text, text, jsonb) from public, anon;
grant execute on function public.cr_my_page() to authenticated;
grant execute on function public.cr_save_page(text, text, jsonb) to authenticated;
grant execute on function public.cr_public_page(text) to anon, authenticated;
