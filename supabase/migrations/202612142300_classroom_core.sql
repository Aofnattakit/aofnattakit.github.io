-- =====================================================================
--  ห้องเรียนกลาง (ช่วงที่ 1) — ตารางขึ้นต้น cr_  · ไม่แตะตารางของ MathMentor
--  ครูหลายคน: แต่ละครูเห็น/แก้เฉพาะวิชาของตัวเอง · แอดมินเห็นภาพรวม
--  นักเรียน: รายชื่อชุดเดียวทั้งโรงเรียน · เข้าด้วยเลขประจำตัว + PIN ผ่านฟังก์ชัน cr_student_view
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- ครู ----------
create table if not exists public.cr_teachers (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text not null default '',
  school text not null default 'โรงเรียนบรรหารแจ่มใสวิทยา ๑',
  is_admin boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
-- อีเมลที่แอดมินเชิญไว้ (เข้าระบบครั้งแรกแล้วได้เป็นครูอัตโนมัติ)
create table if not exists public.cr_invites (
  email text primary key,
  invited_by uuid references public.cr_teachers(id) on delete set null,
  created_at timestamptz not null default now()
);
-- แอดมินเริ่มต้น
create table if not exists public.cr_config (k text primary key, v text not null);
insert into public.cr_config(k, v) values ('admin_email', 'kruaof.nattakit@gmail.com') on conflict (k) do nothing;

-- ---------- นักเรียน (ชุดเดียวทั้งโรงเรียน) ----------
create table if not exists public.cr_students (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code ~ '^[0-9A-Za-z]{2,12}$'),
  name text not null default '',
  cls text not null default '',
  no int,
  pin text not null default lpad((floor(random() * 9000) + 1000)::int::text, 4, '0'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cr_students_cls on public.cr_students(cls);

-- ---------- รายวิชา (ของครูแต่ละคน) ----------
create table if not exists public.cr_subjects (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.cr_teachers(id) on delete cascade,
  code text not null default '',
  name text not null default 'รายวิชาใหม่',
  year text not null default '',
  term text not null default '',
  classes text[] not null default '{}',
  settings jsonb not null default '{}'::jsonb,
  archived boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists cr_subjects_teacher on public.cr_subjects(teacher_id);

create table if not exists public.cr_assignments (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.cr_subjects(id) on delete cascade,
  title text not null default '',
  type text not null default 'pre' check (type in ('pre','mid','post','final')),
  max int not null default 10 check (max >= 0),
  scope text not null default 'all',          -- all หรือชื่อห้อง เช่น ม.3/1
  due date,
  due_time text not null default '',
  late_policy text not null default '',       -- '' = หักตามเกณฑ์ · none = ไม่หัก
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists cr_assignments_subject on public.cr_assignments(subject_id);
create index if not exists cr_assignments_due on public.cr_assignments(due);

create table if not exists public.cr_scores (
  assignment_id uuid not null references public.cr_assignments(id) on delete cascade,
  student_id uuid not null references public.cr_students(id) on delete cascade,
  score numeric,
  status text check (status in ('ok','late','missing','excused')),
  submitted_at timestamptz,
  note text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (assignment_id, student_id)
);
create index if not exists cr_scores_student on public.cr_scores(student_id);

create table if not exists public.cr_attendance (
  subject_id uuid not null references public.cr_subjects(id) on delete cascade,
  date date not null,
  period text not null default '',
  student_id uuid not null references public.cr_students(id) on delete cascade,
  cls text not null default '',
  st text not null check (st in ('p','l','a','e')),
  primary key (subject_id, date, period, student_id)
);
create index if not exists cr_attendance_student on public.cr_attendance(student_id);

create table if not exists public.cr_log (
  id bigserial primary key,
  subject_id uuid references public.cr_subjects(id) on delete cascade,
  teacher_id uuid default auth.uid(),
  at timestamptz not null default now(),
  act text not null,
  student_id uuid,
  assignment_id uuid,
  from_v text, to_v text, note text
);
create index if not exists cr_log_subject on public.cr_log(subject_id, at desc);

-- กันเดา PIN: ผิด 5 ครั้ง พัก 10 นาที
create table if not exists public.cr_pin_fail (
  code text primary key,
  n int not null default 0,
  until timestamptz
);

-- ---------- ฟังก์ชันช่วยตรวจสิทธิ์ ----------
create or replace function public.cr_is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from cr_teachers where id = auth.uid() and active)
$$;
create or replace function public.cr_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from cr_teachers where id = auth.uid() and active and is_admin)
$$;
create or replace function public.cr_owns_subject(p_subject uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from cr_subjects s join cr_teachers t on t.id = s.teacher_id
                where s.id = p_subject and s.teacher_id = auth.uid() and t.active)
$$;
create or replace function public.cr_owns_assignment(p_asg uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from cr_assignments a join cr_subjects s on s.id = a.subject_id join cr_teachers t on t.id = s.teacher_id
                where a.id = p_asg and s.teacher_id = auth.uid() and t.active)
$$;

-- ---------- เปิดกฎความปลอดภัย (RLS) ----------
alter table public.cr_teachers   enable row level security;
alter table public.cr_invites    enable row level security;
alter table public.cr_config     enable row level security;
alter table public.cr_students   enable row level security;
alter table public.cr_subjects   enable row level security;
alter table public.cr_assignments enable row level security;
alter table public.cr_scores     enable row level security;
alter table public.cr_attendance enable row level security;
alter table public.cr_log        enable row level security;
alter table public.cr_pin_fail   enable row level security;   -- ไม่มี policy = เข้าได้เฉพาะผ่านฟังก์ชัน

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename like 'cr\_%' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- ครู: เห็นรายชื่อครูด้วยกัน (ชื่อ) · แก้ชื่อตัวเองได้ · แอดมินจัดการทั้งหมด
create policy cr_teachers_sel on public.cr_teachers for select to authenticated using (cr_is_teacher());
create policy cr_teachers_self on public.cr_teachers for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy cr_teachers_admin on public.cr_teachers for all to authenticated using (cr_is_admin()) with check (cr_is_admin());
create policy cr_invites_admin on public.cr_invites for all to authenticated using (cr_is_admin()) with check (cr_is_admin());

-- นักเรียน: ครูทุกคนเห็นรายชื่อและเพิ่มได้ · แก้ชื่อ/ลบ เฉพาะแอดมิน
create policy cr_students_sel on public.cr_students for select to authenticated using (cr_is_teacher());
create policy cr_students_ins on public.cr_students for insert to authenticated with check (cr_is_teacher());
create policy cr_students_upd on public.cr_students for update to authenticated using (cr_is_admin()) with check (cr_is_admin());
create policy cr_students_del on public.cr_students for delete to authenticated using (cr_is_admin());

-- วิชา + ข้อมูลในวิชา: เจ้าของเท่านั้น · แอดมินดูได้อย่างเดียว
create policy cr_subjects_own on public.cr_subjects for all to authenticated
  using (teacher_id = auth.uid() and cr_is_teacher()) with check (teacher_id = auth.uid() and cr_is_teacher());
create policy cr_subjects_admin on public.cr_subjects for select to authenticated using (cr_is_admin());

create policy cr_asg_own on public.cr_assignments for all to authenticated
  using (cr_owns_subject(subject_id)) with check (cr_owns_subject(subject_id));
create policy cr_asg_admin on public.cr_assignments for select to authenticated using (cr_is_admin());

create policy cr_sco_own on public.cr_scores for all to authenticated
  using (cr_owns_assignment(assignment_id)) with check (cr_owns_assignment(assignment_id));
create policy cr_sco_admin on public.cr_scores for select to authenticated using (cr_is_admin());

create policy cr_att_own on public.cr_attendance for all to authenticated
  using (cr_owns_subject(subject_id)) with check (cr_owns_subject(subject_id));
create policy cr_att_admin on public.cr_attendance for select to authenticated using (cr_is_admin());

create policy cr_log_own on public.cr_log for select to authenticated using (cr_owns_subject(subject_id) or cr_is_admin());
create policy cr_log_ins on public.cr_log for insert to authenticated with check (cr_owns_subject(subject_id));

-- กันครูทั่วไปแก้ช่องสำคัญของตัวเอง (is_admin, active, email)
create or replace function public.cr_protect_teacher() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not cr_is_admin() and auth.uid() is not null then
    new.is_admin := old.is_admin; new.active := old.active; new.email := old.email; new.id := old.id;
  end if;
  return new;
end $$;
drop trigger if exists cr_protect_teacher on public.cr_teachers;
create trigger cr_protect_teacher before update on public.cr_teachers for each row execute function public.cr_protect_teacher();

-- เก็บเวลาแก้ไขคะแนน/นักเรียน
create or replace function public.cr_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); if tg_table_name = 'cr_scores' then new.updated_by := auth.uid(); end if; return new; end $$;
drop trigger if exists cr_touch on public.cr_scores;
create trigger cr_touch before insert or update on public.cr_scores for each row execute function public.cr_touch();
drop trigger if exists cr_touch on public.cr_students;
create trigger cr_touch before update on public.cr_students for each row execute function public.cr_touch();

-- ---------- เข้าระบบครู: เรียกหลังล็อกอิน Google ----------
-- คืนข้อมูลครู ถ้าเป็นแอดมินเริ่มต้นหรือได้รับเชิญ จะสร้างบัญชีครูให้อัตโนมัติ · ไม่ได้รับเชิญ = null
create or replace function public.cr_me() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text; nm text; me cr_teachers;
begin
  if uid is null then return null; end if;
  select * into me from cr_teachers where id = uid;
  if found then return row_to_json(me); end if;
  select lower(email), coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', '') into em, nm from auth.users where id = uid;
  if em = lower((select v from cr_config where k = 'admin_email')) then
    insert into cr_teachers(id, email, name, is_admin) values (uid, em, nm, true) returning * into me;
  elsif exists(select 1 from cr_invites where lower(email) = em) then
    insert into cr_teachers(id, email, name) values (uid, em, nm) returning * into me;
    delete from cr_invites where lower(email) = em;
  else
    return null;
  end if;
  return row_to_json(me);
end $$;

-- ครูเปลี่ยน PIN นักเรียนที่ตัวเองสอน (หรือแอดมินเปลี่ยนให้ใครก็ได้)
create or replace function public.cr_reset_pin(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare np text := lpad((floor(random() * 9000) + 1000)::int::text, 4, '0'); s cr_students;
begin
  select * into s from cr_students where code = p_code;
  if not found then raise exception 'ไม่พบเลขประจำตัวนี้'; end if;
  if not (cr_is_admin() or exists(select 1 from cr_subjects where teacher_id = auth.uid() and not archived and s.cls = any(classes))) then
    raise exception 'เปลี่ยน PIN ได้เฉพาะนักเรียนในห้องที่สอน';
  end if;
  update cr_students set pin = np where id = s.id;
  delete from cr_pin_fail where code = p_code;
  return np;
end $$;

-- ---------- มุมนักเรียน: ภาระงานทุกวิชาในหน้าเดียว (ผิด = คืน {error}) ----------
create or replace function public.cr_student_view(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare s cr_students; f cr_pin_fail; out json;
begin
  p_code := trim(coalesce(p_code, '')); p_pin := trim(coalesce(p_pin, ''));
  select * into f from cr_pin_fail where code = p_code;
  if found and f.until is not null and f.until > now() then
    return json_build_object('error', 'ใส่รหัสผิดหลายครั้ง ระบบพักไว้ 10 นาที แล้วค่อยลองใหม่');
  end if;
  select * into s from cr_students where code = p_code and active;
  if not found or s.pin <> p_pin then
    insert into cr_pin_fail(code, n) values (p_code, 1)
      on conflict (code) do update set n = case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end,
        until = case when (case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end) >= 5
                     then now() + interval '10 minutes' else null end;
    -- คืนข้อความแทน raise เพื่อให้จำนวนครั้งที่ผิดถูกบันทึก (raise จะยกเลิกการบันทึก)
    if s.id is null then return json_build_object('error', 'ไม่พบเลขประจำตัวนี้'); end if;
    return json_build_object('error', 'PIN ไม่ถูกต้อง');
  end if;
  delete from cr_pin_fail where code = p_code;

  select json_build_object(
    'student', json_build_object('code', s.code, 'name', s.name, 'cls', s.cls, 'no', s.no),
    'subjects', coalesce((
      select json_agg(json_build_object(
        'id', sj.id, 'code', sj.code, 'name', sj.name, 'year', sj.year, 'term', sj.term, 'settings', sj.settings,
        'teacher', t.name,
        'assignments', coalesce((select json_agg(json_build_object(
            'id', a.id, 'title', a.title, 'type', a.type, 'max', a.max, 'scope', a.scope, 'due', a.due,
            'dueTime', a.due_time, 'latePolicy', a.late_policy) order by a.sort, a.due nulls last, a.created_at)
          from cr_assignments a where a.subject_id = sj.id and (a.scope = 'all' or a.scope = s.cls)), '[]'::json),
        'scores', coalesce((select json_object_agg(sc.assignment_id, json_build_object(
            'score', sc.score, 'st', sc.status, 'at', sc.submitted_at, 'note', sc.note))
          from cr_scores sc join cr_assignments a on a.id = sc.assignment_id
          where a.subject_id = sj.id and sc.student_id = s.id), '{}'::json),
        'att', coalesce((select json_agg(json_build_object('date', at.date, 'period', at.period, 'st', at.st) order by at.date, at.period)
          from cr_attendance at where at.subject_id = sj.id and at.student_id = s.id), '[]'::json)
      ) order by sj.sort, sj.name)
      from cr_subjects sj join cr_teachers t on t.id = sj.teacher_id
      where not sj.archived and t.active and s.cls = any(sj.classes)), '[]'::json)
  ) into out;
  return out;
end $$;

-- ---------- ปฏิทินภาระงานรายห้อง (เห็นแค่จำนวนชิ้นงาน ไม่เห็นคะแนน) ----------
create or replace function public.cr_class_load(p_cls text, p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not cr_is_teacher() then raise exception 'สำหรับครูเท่านั้น'; end if;
  return coalesce((
    select json_agg(json_build_object('due', a.due, 'title', a.title, 'subject', sj.name, 'code', sj.code,
                                      'teacher', t.name, 'mine', sj.teacher_id = auth.uid()) order by a.due, sj.name)
    from cr_assignments a join cr_subjects sj on sj.id = a.subject_id join cr_teachers t on t.id = sj.teacher_id
    where not sj.archived and t.active and p_cls = any(sj.classes) and (a.scope = 'all' or a.scope = p_cls)
      and a.due between p_from and p_to), '[]'::json);
end $$;

-- ---------- สิทธิ์เรียกใช้ ----------
revoke all on function public.cr_student_view(text, text) from public;
grant execute on function public.cr_student_view(text, text) to anon, authenticated;
revoke all on function public.cr_me() from public, anon;
grant execute on function public.cr_me() to authenticated;
revoke all on function public.cr_reset_pin(text) from public, anon;
grant execute on function public.cr_reset_pin(text) to authenticated;
revoke all on function public.cr_class_load(text, date, date) from public, anon;
grant execute on function public.cr_class_load(text, date, date) to authenticated;

grant select, insert, update, delete on public.cr_teachers, public.cr_invites, public.cr_students, public.cr_subjects,
  public.cr_assignments, public.cr_scores, public.cr_attendance to authenticated;
grant select, insert on public.cr_log to authenticated;
grant usage, select on sequence public.cr_log_id_seq to authenticated;
revoke all on public.cr_config, public.cr_pin_fail from anon, authenticated;
revoke all on public.cr_teachers, public.cr_invites, public.cr_students, public.cr_subjects,
  public.cr_assignments, public.cr_scores, public.cr_attendance, public.cr_log from anon;
