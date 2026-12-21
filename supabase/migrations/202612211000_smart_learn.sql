-- BJ1 Smart Learn (แอปนักเรียน) · 21 ธ.ค. 69
-- 1) แก้: ชิ้นงานที่สั่ง "ทั้งชั้น" (เช่น ม.3) ไม่ขึ้นในมุมนักเรียน ทั้งที่ฝั่งครูนับเป็นงานของนักเรียนคนนั้น
--    → นักเรียนเห็นงานไม่ครบ และจิตพิสัย/เกรดฝั่งนักเรียนอาจไม่ตรงกับฝั่งครู (ใช้วิธีตัดชั้นแบบเดียวกับ gradeOf ใน Smart Score)
-- 2) ประกาศจากครู (cr_announcements) ส่งให้นักเรียนผ่าน cr_student_view
-- 3) cr_student_view คืนหน้าทางลัดของครูที่สอนนักเรียนคนนั้นด้วย (pages)
-- ค่าที่ cr_student_view คืนเดิมยังเหมือนเดิมทุกช่อง (เพิ่มช่องใหม่อย่างเดียว) Smart Score หน้านักเรียนเดิมจึงใช้ได้ต่อ

create table if not exists public.cr_announcements (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.cr_teachers(id) on delete cascade,
  subject_id uuid references public.cr_subjects(id) on delete cascade,   -- ว่าง = ทุกวิชาของครูท่านนี้
  scope text not null default 'all',                                     -- all · ชื่อห้อง (ม.5/7) · ชั้น (ม.5)
  title text not null check (length(trim(title)) between 1 and 120),
  body text not null default '' check (length(body) <= 2000),
  link text not null default '' check (link = '' or link ~* '^https?://[^\s<>"]+$'),
  pinned boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists cr_announcements_teacher on public.cr_announcements(teacher_id, created_at desc);
alter table public.cr_announcements enable row level security;
drop policy if exists cr_ann_own on public.cr_announcements;
create policy cr_ann_own on public.cr_announcements for all to authenticated
  using (cr_is_teacher() and teacher_id = auth.uid())
  with check (cr_is_teacher() and teacher_id = auth.uid()
              and (subject_id is null or exists (select 1 from public.cr_subjects x where x.id = subject_id and x.teacher_id = auth.uid())));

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
          from cr_assignments a where a.subject_id = sj.id and (a.scope = 'all' or a.scope = s.cls or a.scope = trim(regexp_replace(s.cls, '[/-].*$', '')))), '[]'::json),
        'scores', coalesce((select json_object_agg(sc.assignment_id, json_build_object(
            'score', sc.score, 'st', sc.status, 'at', sc.submitted_at, 'note', sc.note))
          from cr_scores sc join cr_assignments a on a.id = sc.assignment_id
          where a.subject_id = sj.id and sc.student_id = s.id), '{}'::json),
        'att', coalesce((select json_agg(json_build_object('date', at.date, 'period', at.period, 'st', at.st) order by at.date, at.period)
          from cr_attendance at where at.subject_id = sj.id and at.student_id = s.id), '[]'::json)
      ) order by sj.sort, sj.name)
      from cr_subjects sj join cr_teachers t on t.id = sj.teacher_id
      where not sj.archived and t.active and cr_cls_match(s.cls, sj.classes)), '[]'::json),
    -- ประกาศจากครูที่สอนนักเรียนคนนี้ (เฉพาะวิชา/ห้อง/ชั้นของตัวเอง ยังไม่หมดอายุ)
    'announcements', coalesce((
      select json_agg(json_build_object('id', an.id, 'title', an.title, 'body', an.body, 'link', an.link, 'pinned', an.pinned,
          'at', to_char(an.created_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'), 'teacher', t.name,
          'subject', coalesce(sj.name, '')) order by an.pinned desc, an.created_at desc)
      from (select * from cr_announcements x order by x.created_at desc limit 200) an
      join cr_teachers t on t.id = an.teacher_id and t.active
      left join cr_subjects sj on sj.id = an.subject_id
      where (an.expires_at is null or an.expires_at > now())
        and (an.scope = 'all' or an.scope = s.cls or an.scope = trim(regexp_replace(s.cls, '[/-].*$', '')))
        and exists (select 1 from cr_subjects y where y.teacher_id = an.teacher_id and not y.archived and cr_cls_match(s.cls, y.classes)
                    and (an.subject_id is null or y.id = an.subject_id))), '[]'::json),
    -- หน้าทางลัดของครูที่สอนนักเรียนคนนี้
    'pages', coalesce((
      select json_agg(json_build_object('slug', p.slug, 'title', p.title, 'teacher', t.name, 'links', p.links) order by t.name)
      from cr_pages p join cr_teachers t on t.id = p.teacher_id and t.active
      where exists (select 1 from cr_subjects y where y.teacher_id = p.teacher_id and not y.archived and cr_cls_match(s.cls, y.classes))), '[]'::json)
  ) into out;
  return out;
end $$;


-- ภาระงานรายห้อง (ฝั่งครู) ก็นับงานทั้งชั้นด้วย
create or replace function public.cr_class_load(p_cls text, p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not cr_is_teacher() then raise exception 'สำหรับครูเท่านั้น'; end if;
  return coalesce((
    select json_agg(json_build_object('due', a.due, 'title', a.title, 'subject', sj.name, 'code', sj.code,
                                      'teacher', t.name, 'mine', sj.teacher_id = auth.uid()) order by a.due, sj.name)
    from cr_assignments a join cr_subjects sj on sj.id = a.subject_id join cr_teachers t on t.id = sj.teacher_id
    where not sj.archived and t.active and cr_cls_match(p_cls, sj.classes) and (a.scope = 'all' or a.scope = p_cls or a.scope = trim(regexp_replace(p_cls, '[/-].*$', '')))
      and a.due between p_from and p_to), '[]'::json);
end $$;
