-- ProofQuiz ย้ายมาฐานข้อมูลกลาง (รอบ 2 · 21 ธ.ค. 69)
-- ตรรกะสอบ/ตรวจ/กันโกง ยังเป็นโค้ดชุดเดิมของ ProofQuiz (รันใน Edge Function "proofquiz")
-- ตารางนี้แทน Google Sheet: ตั้งค่า/ตารางสอบ/คลังข้อสอบ (pq_kv) · ผลรายครั้ง (pq_attempts) · สมุดคะแนน (pq_summary) · บันทึกการฝึก (pq_practice)
-- นักเรียนใช้รายชื่อและ PIN ของ BJ1 (cr_students) · คะแนนครั้งที่ดีที่สุดเข้าชิ้นงานใน Smart Score ตามที่ผูกไว้ (pq_links)
-- ทุกตารางเข้าได้เฉพาะผ่าน Edge Function (service_role) ไม่มีสิทธิ์อ่านจากหน้าเว็บโดยตรง

create table if not exists public.pq_kv (k text primary key, v jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.pq_attempts (
  exam_id text not null, sid text not null, no int not null, data jsonb not null, updated_at timestamptz not null default now(),
  primary key (exam_id, sid, no));
create table if not exists public.pq_summary (
  exam_id text not null, sid text not null, data jsonb not null, updated_at timestamptz not null default now(),
  primary key (exam_id, sid));
create table if not exists public.pq_practice (id bigserial primary key, sid text not null, set_id text not null, at bigint not null, data jsonb not null);
create index if not exists pq_practice_sid on public.pq_practice(sid);
create table if not exists public.pq_links (
  exam_id text primary key, assignment_id uuid not null references public.cr_assignments(id) on delete cascade, created_at timestamptz not null default now());
alter table public.pq_kv enable row level security;
alter table public.pq_attempts enable row level security;
alter table public.pq_summary enable row level security;
alter table public.pq_practice enable row level security;
alter table public.pq_links enable row level security;

-- ---------- ตรวจ PIN นักเรียน (ผิด 5 ครั้ง พัก 10 นาที ใช้ตารางเดียวกับ Smart Score) ----------
create or replace function public.pq_auth(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare s cr_students; f cr_pin_fail;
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
    if s.id is null then return json_build_object('error', 'ไม่พบเลขประจำตัวนี้ ใช้เลขประจำตัวเดียวกับ BJ1 Smart Score'); end if;
    return json_build_object('error', 'PIN ไม่ถูกต้อง (ใช้ PIN เดียวกับ Smart Score) ถ้าลืม PIN ให้แจ้งครู');
  end if;
  delete from cr_pin_fail where code = p_code;
  return json_build_object('ok', true, 'sid', s.code, 'name', s.name, 'room', regexp_replace(s.cls, '^ม\.', ''));
end $$;

-- ---------- อัปเดตคะแนนใน Smart Score: ครั้งที่ดีที่สุดจากทุกรอบที่ผูกกับชิ้นงานเดียวกัน (รอบปกติ + สอบซ่อม) ----------
create or replace function public.pq_sync_score(p_assignment uuid, p_sid text) returns void
language plpgsql security definer set search_path = public as $$
declare stu uuid; b jsonb;
begin
  select id into stu from cr_students where code = p_sid;
  if stu is null then return; end if;
  select su.data into b from pq_summary su join pq_links l on l.exam_id = su.exam_id
    where l.assignment_id = p_assignment and su.sid = p_sid
    order by (su.data->>'score')::numeric desc, (su.data->>'raw')::numeric desc, (su.data->>'timeMs')::numeric asc limit 1;
  if b is null then
    delete from cr_scores where assignment_id = p_assignment and student_id = stu and note = 'ProofQuiz';
    return;
  end if;
  insert into cr_scores(assignment_id, student_id, score, status, submitted_at, note, updated_at)
    values (p_assignment, stu, (b->>'score')::numeric, 'ok', to_timestamp(coalesce((b->>'lastAt')::numeric, extract(epoch from now()) * 1000) / 1000), 'ProofQuiz', now())
  on conflict (assignment_id, student_id) do update set score = excluded.score, status = 'ok', submitted_at = excluded.submitted_at, note = 'ProofQuiz', updated_at = now();
end $$;

-- ---------- โหลดข้อมูลที่ Edge Function ต้องใช้ในคำสั่งหนึ่ง ----------
-- p_need: {"attempts":[{"e":examId,"s":sid}], "exams":[examId], "roster":"all"|"" , "one":[sid]}
create or replace function public.pq_load(p_need jsonb) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  return json_build_object(
    'kv', coalesce((select json_object_agg(k, v) from pq_kv), '{}'::json),
    'summary', coalesce((select json_agg(data) from pq_summary), '[]'::json),
    'practice', coalesce((select json_agg(data order by at) from pq_practice), '[]'::json),
    'links', coalesce((select json_object_agg(l.exam_id, json_build_object('assignment', l.assignment_id, 'title', a.title, 'subject', sj.name, 'code', sj.code, 'type', a.type, 'max', a.max))
       from pq_links l join cr_assignments a on a.id = l.assignment_id join cr_subjects sj on sj.id = a.subject_id), '{}'::json),
    'attempts', coalesce((select json_agg(t.data order by t.exam_id, t.sid, t.no) from pq_attempts t
       where (t.exam_id, t.sid) in (select x->>'e', x->>'s' from jsonb_array_elements(coalesce(p_need->'attempts', '[]')) x)
          or t.exam_id in (select jsonb_array_elements_text(coalesce(p_need->'exams', '[]')))), '[]'::json),
    'roster', coalesce((select json_agg(json_build_object('sid', s.code, 'name', s.name, 'room', regexp_replace(s.cls, '^ม\.', ''), 'pin', '') order by s.cls, s.no, s.code)
       from cr_students s where s.active and (p_need->>'roster' = 'all' or s.code in (select jsonb_array_elements_text(coalesce(p_need->'one', '[]'))))), '[]'::json)
  );
end $$;

-- ---------- บันทึกการเปลี่ยนแปลงทั้งหมดของคำสั่งหนึ่งในครั้งเดียว ----------
create or replace function public.pq_save(p_ops jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare o jsonb; d jsonb; aid uuid; n int := 0;
begin
  for o in select * from jsonb_array_elements(coalesce(p_ops, '[]')) loop
    d := o->'data'; n := n + 1;
    case o->>'op'
      when 'kv' then
        insert into pq_kv(k, v, updated_at) values (o->>'k', o->'v', now()) on conflict (k) do update set v = excluded.v, updated_at = now();
      when 'att' then
        insert into pq_attempts(exam_id, sid, no, data, updated_at) values (d->>'examId', d->>'sid', (d->>'no')::int, d, now())
        on conflict (exam_id, sid, no) do update set data = excluded.data, updated_at = now();
      when 'delAtt' then
        delete from pq_attempts where exam_id = o->>'examId' and sid = o->>'sid';
      when 'dropRound' then
        delete from pq_attempts where exam_id = o->>'examId';
      when 'sum' then
        insert into pq_summary(exam_id, sid, data, updated_at) values (d->>'examId', d->>'sid', d, now())
        on conflict (exam_id, sid) do update set data = excluded.data, updated_at = now();
        select assignment_id into aid from pq_links where exam_id = d->>'examId';
        if aid is not null then perform pq_sync_score(aid, d->>'sid'); end if;
      when 'delSum' then
        delete from pq_summary where exam_id = o->>'examId' and sid = o->>'sid';
        select assignment_id into aid from pq_links where exam_id = o->>'examId';
        if aid is not null then perform pq_sync_score(aid, o->>'sid'); end if;
      when 'prac' then
        insert into pq_practice(sid, set_id, at, data) values (d->>'sid', d->>'setId', (d->>'at')::bigint, d);
      else raise exception 'pq_save: ไม่รู้จัก %', o->>'op';
    end case;
  end loop;
  return json_build_object('ok', true, 'n', n);
end $$;

-- ---------- ผูกรอบสอบกับชิ้นงานใน Smart Score แล้วเติมคะแนนที่มีอยู่ ----------
create or replace function public.pq_link(p_exam text, p_assignment uuid) returns json
language plpgsql security definer set search_path = public as $$
declare old uuid; r record;
begin
  select assignment_id into old from pq_links where exam_id = p_exam;
  if p_assignment is null then
    delete from pq_links where exam_id = p_exam;
  else
    insert into pq_links(exam_id, assignment_id) values (p_exam, p_assignment) on conflict (exam_id) do update set assignment_id = excluded.assignment_id;
  end if;
  for r in select sid from pq_summary where exam_id = p_exam loop
    if old is not null and old is distinct from p_assignment then perform pq_sync_score(old, r.sid); end if;
    if p_assignment is not null then perform pq_sync_score(p_assignment, r.sid); end if;
  end loop;
  return json_build_object('ok', true);
end $$;

-- รายวิชาและชิ้นงานของครู (ให้เลือกตอนสร้างรอบสอบ)
create or replace function public.pq_targets(p_teacher uuid) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', sj.id, 'code', sj.code, 'name', sj.name, 'classes', sj.classes,
    'assignments', coalesce((select json_agg(json_build_object('id', a.id, 'title', a.title, 'type', a.type, 'max', a.max, 'scope', a.scope) order by a.sort, a.created_at)
      from cr_assignments a where a.subject_id = sj.id), '[]'::json)) order by sj.sort, sj.name), '[]'::json)
  from cr_subjects sj where sj.teacher_id = p_teacher and not sj.archived
$$;

-- สร้างชิ้นงานใหม่ในวิชาของครู
create or replace function public.pq_new_assignment(p_teacher uuid, p_subject uuid, p_title text, p_type text, p_max int, p_due date) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from cr_subjects x where x.id = p_subject and x.teacher_id = p_teacher) then raise exception 'ไม่ใช่รายวิชาของครู'; end if;
  if p_type not in ('pre','mid','post','final') then raise exception 'ประเภทคะแนนไม่ถูกต้อง'; end if;
  insert into cr_assignments(subject_id, title, type, max, scope, due, sort)
    values (p_subject, left(trim(p_title), 120), p_type, greatest(0, coalesce(p_max, 5)), 'all', p_due,
            coalesce((select max(y.sort) + 1 from cr_assignments y where y.subject_id = p_subject), 0))
    returning cr_assignments.id into v_id;
  return v_id;
end $$;

-- ครูของ ProofQuiz ที่เข้าด้วยรหัสครู = แอดมิน (เจ้าของระบบ)
create or replace function public.pq_admin() returns uuid
language sql stable security definer set search_path = public as $$
  select t.id from cr_teachers t where t.email = (select v from cr_config where k = 'admin_email') limit 1
$$;
create or replace function public.pq_is_teacher(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cr_teachers where id = p_uid and active)
$$;

do $$ declare f text; begin
  foreach f in array array['pq_auth(text,text)','pq_sync_score(uuid,text)','pq_load(jsonb)','pq_save(jsonb)','pq_link(text,uuid)','pq_targets(uuid)',
                           'pq_new_assignment(uuid,uuid,text,text,int,date)','pq_admin()','pq_is_teacher(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function public.%s to service_role', f); end if;
  end loop;
end $$;

-- ---------- ผูกรอบสอบเดิม (13 พ.ย. 69) ตามที่ครูยืนยัน ----------
do $$
declare adm uuid := public.pq_admin(); m6 uuid; m4 uuid; a_sys uuid; a_seq uuid;
begin
  if adm is null then return; end if;
  select id into m6 from cr_subjects where teacher_id = adm and code = 'ค23102' and not archived limit 1;
  select id into m4 from cr_subjects where teacher_id = adm and code = 'ค32102' and not archived limit 1;
  if m6 is not null then
    select id into a_sys from cr_assignments where subject_id = m6 and title = 'ทดสอบ ระบบสมการ' limit 1;
    if a_sys is not null then
      insert into pq_links(exam_id, assignment_id) values ('M3LINSYS1-33-1113', a_sys), ('M3LINSYS1-311-1113', a_sys) on conflict do nothing;
    end if;
  end if;
  if m4 is not null then
    select id into a_seq from cr_assignments where subject_id = m4 and title = 'ProofQuiz ลำดับเลขคณิต' limit 1;
    if a_seq is null then a_seq := public.pq_new_assignment(adm, m4, 'ProofQuiz ลำดับเลขคณิต', 'pre', 5, null); end if;
    insert into pq_links(exam_id, assignment_id) values ('M5SEQAP-57-1113', a_seq), ('M5SEQAP-58-1113', a_seq) on conflict do nothing;
  end if;
end $$;
