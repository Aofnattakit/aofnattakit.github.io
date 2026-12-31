-- นักเรียนถ่ายรูปส่งงานใน Smart Learn · ครูตรวจใน Smart Score (31 ธ.ค. 69)
-- กติกา: ส่งรูปแล้ว = แถวใน cr_scores ที่ยังไม่มีคะแนน (เหมือนครูสแกนรับงาน) สูตรคะแนน/งานค้าง/จิตพิสัยจึงไม่ต้องแก้
--   เวลาส่ง = ครั้งแรก (first_at) แม้ครูส่งกลับแก้ · ยกเว้นเหตุผล "ส่งผิดงาน" และ "รูปเปล่า/ไม่ได้ทำ" นับใหม่
--   รูปอยู่ในที่เก็บส่วนตัว cr-work ไม่มี policy ให้ anon/authenticated · เข้าถึงผ่าน Edge Function (ลิงก์ลงชื่อหมดอายุเอง) เท่านั้น

alter table public.cr_assignments add column if not exists photo boolean not null default false;
alter table public.cr_assignments add column if not exists grade_mode text not null default 'fast';
alter table public.cr_assignments add column if not exists items int[] not null default '{}';
alter table public.cr_assignments drop constraint if exists cr_asg_grade_mode;
alter table public.cr_assignments add constraint cr_asg_grade_mode check (grade_mode in ('fast','item','pass'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cr-work', 'cr-work', false, 1572864, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.cr_submits (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.cr_assignments(id) on delete cascade,
  student_id uuid not null references public.cr_students(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','wait','back','done')),
  paths text[] not null default '{}',        -- รูปที่ส่งแล้ว (รูปย่อ = ชื่อเดียวกันลงท้าย _t.jpg ของรูปแรก)
  new_paths text[] not null default '{}',    -- กำลังอัปโหลด ยังไม่ยืนยัน
  new_at timestamptz,
  first_at timestamptz, at timestamptz,
  items int[], why text not null default '', tries int not null default 0,
  undo jsonb,
  unique (assignment_id, student_id)
);
create index if not exists cr_submits_student on public.cr_submits(student_id);
alter table public.cr_submits enable row level security;   -- ไม่มี policy = เข้าได้เฉพาะผ่านฟังก์ชัน
create table if not exists public.cr_ph_trash (path text primary key, at timestamptz not null default now());
alter table public.cr_ph_trash enable row level security;
revoke all on public.cr_submits, public.cr_ph_trash from anon, authenticated;

-- ลบงาน/นักเรียน/วิชา → รูปเข้าถังรอลบ (Edge Function ลบไฟล์จริงให้)
create or replace function public.cr_ph_dump(p text[]) returns void language sql security definer set search_path = public as $$
  insert into cr_ph_trash(path) select unnest(p) union select replace(p[1], '.jpg', '_t.jpg') where cardinality(p) > 0 on conflict do nothing
$$;
create or replace function public.cr_ph_ondel() returns trigger language plpgsql security definer set search_path = public as $$
begin perform cr_ph_dump(old.paths); perform cr_ph_dump(old.new_paths); return old; end $$;
drop trigger if exists cr_ph_ondel on public.cr_submits;
create trigger cr_ph_ondel after delete on public.cr_submits for each row execute function public.cr_ph_ondel();

-- เลยกำหนดไหม: เงื่อนไขเดียวกับ dueDate ใน Smart Score (วันส่ง + เวลา ถึงวินาทีที่ 59 เวลาไทย)
create or replace function public.cr_ph_late(p_due date, p_time text, p_at timestamptz) returns boolean language sql immutable as $$
  select p_due is not null and p_at > ((p_due + coalesce(nullif(p_time, ''), '23:59')::time + interval '59 seconds') at time zone 'Asia/Bangkok')
$$;

-- เข้าด้วยเลขประจำตัว + PIN · คืนข้อความแทน raise เพื่อให้จำนวนครั้งที่ผิดถูกบันทึก
create or replace function public.cr_ph_auth(p_code text, p_pin text, out sid uuid, out err text)
language plpgsql security definer set search_path = public as $$
declare s cr_students; f cr_pin_fail;
begin
  p_code := trim(coalesce(p_code, '')); p_pin := trim(coalesce(p_pin, ''));
  select * into f from cr_pin_fail where code = p_code;
  if found and f.until is not null and f.until > now() then err := 'ใส่รหัสผิดหลายครั้ง ระบบพักไว้ 10 นาที แล้วค่อยลองใหม่'; return; end if;
  select * into s from cr_students where code = p_code and active;
  if not found or s.pin <> p_pin then
    insert into cr_pin_fail(code, n) values (p_code, 1)
      on conflict (code) do update set n = case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end,
        until = case when (case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end) >= 5
                     then now() + interval '10 minutes' else null end;
    err := 'PIN ไม่ถูกต้อง'; return;
  end if;
  sid := s.id;
end $$;

-- อุดช่องเดิม: cr_pt_auth ใช้ raise ทำให้จำนวนครั้งที่ใส่ PIN ผิดถูกยกเลิกทุกครั้ง (เดา PIN ได้ไม่จำกัดผ่านบัตรแต้ม)
-- คืน null เมื่อรหัสผิด: ผู้เรียกทุกตัวจะไม่พบข้อมูลของใครเลย
create or replace function public.cr_pt_auth(p_code text, p_pin text) returns uuid
language sql security definer set search_path = public as $$ select sid from cr_ph_auth(p_code, p_pin) $$;

create or replace function public.cr_ph_asg(p_asg uuid, p_sid uuid) returns cr_assignments
language sql stable security definer set search_path = public as $$
  select a.* from cr_assignments a join cr_subjects sj on sj.id = a.subject_id join cr_teachers t on t.id = sj.teacher_id and t.active, cr_students s
  where a.id = p_asg and a.photo and s.id = p_sid and not sj.archived and cr_cls_match(s.cls, sj.classes)
    and (a.scope = 'all' or a.scope = s.cls or a.scope = trim(regexp_replace(s.cls, '[/-].*$', '')))
$$;

-- ---------- นักเรียน ----------
create or replace function public.cr_ph_me(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select * into v from cr_ph_auth(p_code, p_pin);
  if v.err is not null then return json_build_object('error', v.err); end if;
  return json_build_object('items', coalesce((
    select json_object_agg(a.id, json_build_object('mode', a.grade_mode, 'items', a.items, 'n', coalesce(cardinality(b.paths), 0), 'why', coalesce(b.why, ''),
        'got', case when b.status = 'done' then b.items end, 'first', b.first_at, 'at', b.at,
        'st', case when b.id is null or b.status = 'draft' then '' when b.status = 'back' and sc.score is null then 'back' when sc.score is null then 'wait' else 'done' end))
    from cr_assignments a join cr_subjects sj on sj.id = a.subject_id
    join cr_students s on s.id = v.sid
    left join cr_submits b on b.assignment_id = a.id and b.student_id = s.id
    left join cr_scores sc on sc.assignment_id = a.id and sc.student_id = s.id
    where a.photo and not sj.archived and cr_cls_match(s.cls, sj.classes)
      and (a.scope = 'all' or a.scope = s.cls or a.scope = trim(regexp_replace(s.cls, '[/-].*$', '')))), '{}'::json));
end $$;

create or replace function public.cr_ph_start(p_code text, p_pin text, p_asg uuid, p_n int) returns json
language plpgsql security definer set search_path = public as $$
declare v record; a cr_assignments; b cr_submits; sc cr_scores; np text[];
begin
  select * into v from cr_ph_auth(p_code, p_pin);
  if v.err is not null then return json_build_object('error', v.err); end if;
  if p_n is null or p_n < 1 or p_n > 3 then return json_build_object('error', 'ส่งได้ครั้งละ 1–3 รูป'); end if;
  select * into a from cr_ph_asg(p_asg, v.sid);
  if a.id is null then return json_build_object('error', 'งานนี้ไม่ได้เปิดให้ส่งรูป'); end if;
  insert into cr_submits(assignment_id, student_id) values (a.id, v.sid) on conflict do nothing;
  select * into b from cr_submits where assignment_id = a.id and student_id = v.sid for update;
  select * into sc from cr_scores where assignment_id = a.id and student_id = v.sid;
  if sc.score is not null then return json_build_object('error', 'ครูให้คะแนนงานนี้แล้ว'); end if;
  if sc.status = 'excused' then return json_build_object('error', 'ครูยกเว้นงานนี้ให้แล้ว ไม่ต้องส่ง'); end if;
  if b.status not in ('draft','back') then return json_build_object('error', 'ส่งแล้ว รอครูตรวจ'); end if;
  if b.tries >= 30 then return json_build_object('error', 'ส่งหลายครั้งเกินไป กรุณาแจ้งครู'); end if;
  perform cr_ph_dump(b.new_paths);
  select array_agg(a.id || '/' || v.sid || '/' || replace(gen_random_uuid()::text, '-', '') || '.jpg') into np from generate_series(1, p_n);
  update cr_submits set new_paths = np, new_at = now(), tries = tries + 1 where id = b.id;
  return json_build_object('id', b.id, 'paths', np);
end $$;

create or replace function public.cr_ph_finish(p_code text, p_pin text, p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare v record; a cr_assignments; b cr_submits; sc cr_scores; t timestamptz;
begin
  select * into v from cr_ph_auth(p_code, p_pin);
  if v.err is not null then return json_build_object('error', v.err); end if;
  select * into b from cr_submits where id = p_id and student_id = v.sid for update;
  if b.id is null then return json_build_object('error', 'ไม่พบการส่งนี้'); end if;
  if cardinality(b.new_paths) = 0 then
    if b.status = 'wait' then return json_build_object('ok', true); end if;   -- กดซ้ำ/เน็ตสะดุด: ถือว่าสำเร็จแล้ว
    return json_build_object('error', 'ยังไม่ได้เลือกรูป'); end if;
  select * into a from cr_ph_asg(b.assignment_id, v.sid);
  if a.id is null then return json_build_object('error', 'งานนี้ปิดรับรูปแล้ว'); end if;
  if (select count(*) from storage.objects o where o.bucket_id = 'cr-work' and o.name = any(b.new_paths)) < cardinality(b.new_paths) then
    return json_build_object('error', 'รูปขึ้นไม่ครบ ลองส่งอีกครั้ง'); end if;
  select * into sc from cr_scores where assignment_id = a.id and student_id = v.sid for update;
  if sc.score is not null or sc.status = 'excused' or b.status not in ('draft','back') then
    return json_build_object('error', 'ครูตรวจงานนี้แล้ว'); end if;
  t := coalesce(b.first_at, now());
  if sc.status in ('ok','late') and sc.submitted_at is not null then t := least(t, sc.submitted_at); end if;   -- ครูสแกนรับสมุดไว้ก่อนแล้ว
  perform cr_ph_dump(b.paths);
  update cr_submits set status = 'wait', paths = new_paths, new_paths = '{}', new_at = null, first_at = t, at = now(), items = null, undo = null where id = b.id;
  insert into cr_scores(assignment_id, student_id, score, status, submitted_at, note)
    values (a.id, v.sid, null, case when cr_ph_late(a.due, a.due_time, t) then 'late' else 'ok' end, t, '')
    on conflict (assignment_id, student_id) do update set status = excluded.status, submitted_at = excluded.submitted_at where cr_scores.score is null;
  return json_build_object('ok', true);
end $$;

create or replace function public.cr_ph_view(p_code text, p_pin text, p_asg uuid) returns json
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  select * into v from cr_ph_auth(p_code, p_pin);
  if v.err is not null then return json_build_object('error', v.err); end if;
  return json_build_object('paths', coalesce((select to_json(paths) from cr_submits where assignment_id = p_asg and student_id = v.sid), '[]'::json));
end $$;

-- ---------- ครู ----------
create or replace function public.cr_ph_list() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', b.id, 'a', b.assignment_id, 's', s.code, 'n', cardinality(b.paths), 'why', b.why, 'items', b.items,
      'first', b.first_at, 'at', b.at, 'st', case when b.status = 'back' and sc.score is null then 'back' when sc.score is null then 'wait' else 'done' end) order by b.first_at), '[]'::json)
  from cr_submits b join cr_assignments a on a.id = b.assignment_id join cr_subjects sj on sj.id = a.subject_id
  join cr_students s on s.id = b.student_id left join cr_scores sc on sc.assignment_id = b.assignment_id and sc.student_id = b.student_id
  where sj.teacher_id = auth.uid() and cr_is_teacher() and not sj.archived and b.status <> 'draft'
$$;

-- p_act: score (ให้คะแนน) · back (ส่งกลับแก้) · undo (เลิกทำครั้งล่าสุด)
create or replace function public.cr_ph_mark(p_id uuid, p_act text, p_score numeric default null, p_items int[] default null, p_why text default '') returns json
language plpgsql security definer set search_path = public as $$
declare b cr_submits; a cr_assignments; sc cr_scores; u jsonb; k int;
begin
  select * into b from cr_submits where id = p_id for update;
  if b.id is null or not cr_owns_assignment(b.assignment_id) then raise exception 'ไม่พบงานนี้ในรายวิชาของครู'; end if;
  select * into a from cr_assignments where id = b.assignment_id;
  select * into sc from cr_scores where assignment_id = b.assignment_id and student_id = b.student_id for update;
  if p_act = 'undo' then
    u := b.undo; if u is null then raise exception 'เลิกทำไม่ได้แล้ว'; end if;
    update cr_submits set status = u->>'status', why = u->>'why', first_at = (u->>'first')::timestamptz,
      items = case when jsonb_typeof(u->'items') = 'array' then array(select jsonb_array_elements_text(u->'items')::int) end, undo = null where id = b.id;
    delete from cr_scores where assignment_id = b.assignment_id and student_id = b.student_id;
    if jsonb_typeof(u->'sc') = 'object' then
      insert into cr_scores(assignment_id, student_id, score, status, submitted_at, note)
        values (b.assignment_id, b.student_id, (u->'sc'->>'score')::numeric, u->'sc'->>'status', (u->'sc'->>'submitted_at')::timestamptz, coalesce(u->'sc'->>'note', ''));
    end if;
  else
    if b.status = 'draft' or cardinality(b.paths) = 0 then raise exception 'นักเรียนยังไม่ได้ส่งรูป'; end if;
    u := jsonb_build_object('status', b.status, 'why', b.why, 'first', b.first_at, 'items', to_jsonb(b.items), 'sc', case when sc.assignment_id is null then null else to_jsonb(sc) end);
    if p_act = 'score' then
      if p_score is null or p_score <> trunc(p_score) or p_score < 0 or p_score > a.max then raise exception 'คะแนนต้องเป็นจำนวนเต็ม 0 ถึง %', a.max; end if;
      if p_items is not null then
        if cardinality(p_items) <> cardinality(a.items) then raise exception 'จำนวนข้อไม่ตรงกับชิ้นงาน'; end if;
        for k in 1..cardinality(p_items) loop if p_items[k] is null or p_items[k] < 0 or p_items[k] > a.items[k] then raise exception 'คะแนนข้อ % ไม่ถูกต้อง', k; end if; end loop;
        if (select sum(x) from unnest(p_items) x) <> p_score then raise exception 'คะแนนรายข้อรวมไม่เท่าคะแนนรวม'; end if;
      end if;
      update cr_submits set status = 'done', why = '', items = p_items, undo = u, first_at = coalesce(first_at, at) where id = b.id returning * into b;
      insert into cr_scores(assignment_id, student_id, score, status, submitted_at, note)
        values (b.assignment_id, b.student_id, p_score, case when cr_ph_late(a.due, a.due_time, b.first_at) then 'late' else 'ok' end, b.first_at, '')
        on conflict (assignment_id, student_id) do update set score = excluded.score, status = excluded.status, submitted_at = excluded.submitted_at, note = '';
    elsif p_act = 'back' then
      if trim(coalesce(p_why, '')) = '' then raise exception 'เลือกเหตุผลก่อน'; end if;
      update cr_submits set status = 'back', why = left(trim(p_why), 200), items = null, undo = u,
        first_at = case when p_why in ('ส่งผิดงาน','รูปเปล่า/ไม่ได้ทำ') then null else first_at end where id = b.id;
      delete from cr_scores where assignment_id = b.assignment_id and student_id = b.student_id;
    else raise exception 'ไม่รู้จักคำสั่ง'; end if;
  end if;
  insert into cr_log(subject_id, act, student_id, assignment_id, from_v, to_v, note)
    values (a.subject_id, 'ตรวจรูป', b.student_id, b.assignment_id, coalesce(sc.score::text, 'ยังไม่มีคะแนน'),
      case p_act when 'score' then p_score::text when 'back' then 'ส่งกลับแก้' else 'เลิกทำ' end, coalesce(p_why, ''));
  select * into sc from cr_scores where assignment_id = b.assignment_id and student_id = b.student_id;
  select * into b from cr_submits where id = p_id;
  return json_build_object('st', case when b.status = 'back' and sc.score is null then 'back' when sc.score is null then 'wait' else 'done' end, 'why', b.why, 'items', b.items, 'first', b.first_at,
    'score', case when sc.assignment_id is null then null else json_build_object('score', sc.score, 'st', sc.status, 'at', to_char(sc.submitted_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'), 'note', sc.note) end);
end $$;

-- ---------- เฉพาะ Edge Function ----------
create or replace function public.cr_ph_paths(p_uid uuid, p_ids uuid[]) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(b.id, b.paths), '{}'::json) from cr_submits b join cr_assignments a on a.id = b.assignment_id join cr_subjects sj on sj.id = a.subject_id
  join cr_teachers t on t.id = sj.teacher_id and t.active where b.id = any(p_ids) and sj.teacher_id = p_uid
$$;
create or replace function public.cr_ph_sweep(p_done text[] default '{}') returns json
language plpgsql security definer set search_path = public as $$
begin
  delete from cr_ph_trash where path = any(p_done);
  perform cr_ph_dump(new_paths) from cr_submits where new_at < now() - interval '1 day' and cardinality(new_paths) > 0;
  update cr_submits set new_paths = '{}', new_at = null where new_at < now() - interval '1 day';
  return coalesce((select json_agg(path) from (select path from cr_ph_trash where at < now() - interval '10 minutes' order by at limit 100) x), '[]'::json);
end $$;

do $$ declare f text; begin
  foreach f in array array['cr_ph_dump(text[])','cr_ph_ondel()','cr_ph_auth(text,text)','cr_pt_auth(text,text)','cr_ph_asg(uuid,uuid)','cr_ph_me(text,text)','cr_ph_start(text,text,uuid,int)','cr_ph_finish(text,text,uuid)',
    'cr_ph_view(text,text,uuid)','cr_ph_list()','cr_ph_mark(uuid,text,numeric,int[],text)','cr_ph_paths(uuid,uuid[])','cr_ph_sweep(text[])'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.cr_ph_me(text,text) to anon, authenticated;
grant execute on function public.cr_ph_list(), public.cr_ph_mark(uuid,text,numeric,int[],text) to authenticated;
grant execute on function public.cr_ph_start(text,text,uuid,int), public.cr_ph_finish(text,text,uuid), public.cr_ph_view(text,text,uuid), public.cr_ph_paths(uuid,uuid[]), public.cr_ph_sweep(text[]) to service_role;
