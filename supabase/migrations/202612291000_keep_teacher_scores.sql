-- กันคะแนนที่ครูกรอก/แก้เองใน Smart Score ไม่ให้ ProofQuiz เขียนทับ (29 ธ.ค. 69)
-- กติกา: note = 'ProofQuiz' หมายถึง "คะแนนนี้ ProofQuiz เป็นคนลง" เท่านั้น · trigger บังคับให้จริงเสมอ
--   ครูบันทึกเอง (ทุกวิธี) → note จะไม่เป็น 'ProofQuiz' → ProofQuiz ไม่แตะอีก
--   ยกเว้นช่องที่ยังไม่มีผลจริง: "ขาดส่ง" หรือยังไม่ให้คะแนน → ลงผลสอบให้ได้

-- 1) คะแนนที่ครูแก้ไว้ก่อนหน้านี้แต่หมายเหตุยังค้างเป็น ProofQuiz → นับเป็นของครู (ไม่เปลี่ยนคะแนน เวลา หรือผู้แก้)
alter table public.cr_scores disable trigger cr_touch;
update public.cr_scores set note = '' where note = 'ProofQuiz' and updated_by is not null;
alter table public.cr_scores enable trigger cr_touch;

-- 2) บังคับความหมายของหมายเหตุ
create or replace function public.cr_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_table_name = 'cr_scores' then
    new.updated_by := auth.uid();
    if new.note = 'ProofQuiz' and coalesce(current_setting('bj1.quiz', true), '') <> '1' then new.note := ''; end if;
  end if;
  return new;
end $$;

-- 3) ผลที่ดีที่สุดจากทุกรอบที่ผูกกับชิ้นงานเดียวกัน
create or replace function public.pq_best(p_assignment uuid, p_sid text) returns jsonb
language sql stable security definer set search_path = public as $$
  select su.data from pq_summary su join pq_links l on l.exam_id = su.exam_id
    where l.assignment_id = p_assignment and su.sid = p_sid
    order by (su.data->>'score')::numeric desc, (su.data->>'raw')::numeric desc, (su.data->>'timeMs')::numeric asc limit 1
$$;

-- 4) ลงคะแนน · p_force = ครูกด "กลับไปใช้คะแนนจาก ProofQuiz"
create or replace function public.pq_put_score(p_assignment uuid, p_sid text, p_force boolean) returns void
language plpgsql security definer set search_path = public as $$
declare stu uuid; b jsonb; at timestamptz;
begin
  select id into stu from cr_students where code = p_sid;
  if stu is null then return; end if;
  b := pq_best(p_assignment, p_sid);
  if b is null then
    delete from cr_scores where assignment_id = p_assignment and student_id = stu and note = 'ProofQuiz';
    return;
  end if;
  at := to_timestamp(coalesce((b->>'lastAt')::numeric, extract(epoch from now()) * 1000) / 1000);
  perform set_config('bj1.quiz', '1', true);
  -- เงื่อนไขอยู่ในคำสั่งเดียวกับการเขียน จึงไม่พลาดแม้ครูบันทึกพร้อมกับที่นักเรียนส่งข้อสอบ
  insert into cr_scores as c (assignment_id, student_id, score, status, submitted_at, note)
    values (p_assignment, stu, (b->>'score')::numeric, 'ok', at, 'ProofQuiz')
  on conflict (assignment_id, student_id) do update
    set score = excluded.score, status = 'ok', submitted_at = excluded.submitted_at, note = 'ProofQuiz'
    where p_force or c.note = 'ProofQuiz' or c.status = 'missing' or (c.score is null and c.status is distinct from 'excused');
  perform set_config('bj1.quiz', '', true);
end $$;

create or replace function public.pq_sync_score(p_assignment uuid, p_sid text) returns void
language sql security definer set search_path = public as $$ select public.pq_put_score(p_assignment, p_sid, false) $$;

-- 5) สำหรับหน้าแก้คะแนนใน Smart Score (เฉพาะครูเจ้าของวิชา)
create or replace function public.cr_quiz_info(p_assignment uuid, p_sid text) returns json
language plpgsql stable security definer set search_path = public as $$
declare b jsonb;
begin
  if not cr_owns_assignment(p_assignment) then raise exception 'ไม่ใช่ชิ้นงานของครู'; end if;
  b := pq_best(p_assignment, p_sid);
  return json_build_object('linked', exists (select 1 from pq_links where assignment_id = p_assignment),
    'score', (b->>'score')::numeric, 'at', (b->>'lastAt')::numeric,
    'fromQuiz', exists (select 1 from cr_scores c join cr_students s on s.id = c.student_id
                        where c.assignment_id = p_assignment and s.code = p_sid and c.note = 'ProofQuiz'));
end $$;

create or replace function public.cr_use_quiz(p_assignment uuid, p_sids text[]) returns json
language plpgsql security definer set search_path = public as $$
declare x text; n int := 0;
begin
  if not cr_owns_assignment(p_assignment) then raise exception 'ไม่ใช่ชิ้นงานของครู'; end if;
  foreach x in array coalesce(p_sids, '{}') loop
    if pq_best(p_assignment, x) is not null then perform pq_put_score(p_assignment, x, true); n := n + 1; end if;
  end loop;
  return json_build_object('ok', true, 'n', n);
end $$;

do $$ declare f text; begin
  foreach f in array array['pq_best(uuid,text)','pq_put_score(uuid,text,boolean)','pq_sync_score(uuid,text)','cr_quiz_info(uuid,text)','cr_use_quiz(uuid,text[])'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function public.%s to service_role', f); end if;
  end loop;
end $$;
grant execute on function public.cr_quiz_info(uuid,text), public.cr_use_quiz(uuid,text[]) to authenticated;
