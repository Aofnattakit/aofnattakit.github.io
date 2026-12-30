-- บัตรสะสมแต้ม Smart Learn (30 ธ.ค. 69)
-- แต้มแยกตามวิชา · ครูเปิด/ปิดและตั้งตัวเลขเองใน settings.pts ของรายวิชา
-- แต้มอัตโนมัติ "คิดสด" จากข้อมูลส่งงานจริงทุกครั้ง (ครูแก้สถานะ → แต้มเปลี่ยนตาม) ไม่เก็บซ้ำ
--   ส่งตรงเวลา (สถานะ ok ของงานเก็บ) · ส่งก่อนกำหนด ≥ 1 วัน · ตรงเวลาติดกันครบ N งาน · ProofQuiz เต็ม/≥80%
-- ตาราง cr_pt_events เก็บเฉพาะ แต้มที่ครูให้เอง (award) และคำขอแลก (redeem: pending/ok/rejected)
-- คะแนนเสริม/คูปองส่งช้า ที่อนุมัติแล้ว → สูตรเกรดใน Smart Score + Smart Learn ใช้ (sc/grade-core.js)
-- คูปองสอบซ่อม ที่อนุมัติแล้ว → ProofQuiz ให้ทำเพิ่ม 1 ครั้งในรอบที่ผูกกับชิ้นงานนั้น (pq_load roster.xa)

create table if not exists public.cr_pt_events (
  id bigserial primary key,
  subject_id uuid not null references public.cr_subjects(id) on delete cascade,
  student_id uuid not null references public.cr_students(id) on delete cascade,
  kind text not null check (kind in ('award','redeem')),
  pts int not null,
  reward text check (reward in ('bonus','late','retake')),
  assignment_id uuid references public.cr_assignments(id) on delete set null,
  status text not null default 'ok' check (status in ('ok','pending','rejected')),
  reason text not null default '',
  by uuid,
  at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists cr_pt_events_subj on public.cr_pt_events(subject_id, student_id);
create index if not exists cr_pt_events_stu on public.cr_pt_events(student_id);
alter table public.cr_pt_events enable row level security;   -- เข้าได้ผ่านฟังก์ชันด้านล่างเท่านั้น
revoke all on public.cr_pt_events from anon, authenticated;

-- ค่าเริ่มต้นของกติกา (ครูแก้ทับได้ทีละค่า)
create or replace function public.cr_pt_cfg(p_settings jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('on', false, 'ontime', 10, 'early', 15, 'streakN', 5, 'streak', 30, 'qFull', 20, 'q80', 10,
    'bonusCost', 100, 'bonusCap', 5, 'lateCost', 150, 'retakeCost', 200, 'gold', 300, 'plat', 700)
    || coalesce(case when jsonb_typeof(p_settings->'pts') = 'object' then p_settings->'pts' end, '{}'::jsonb)
$$;

-- นักเรียนอยู่ในวิชา/ชิ้นงานนี้ไหม (ตรงกับ inSubj / assignsFor ใน Smart Score)
create or replace function public.cr_pt_grade(p_cls text) returns text language sql immutable as $$
  select trim(case when p_cls ~ '[/-]' then regexp_replace(p_cls, '[/-].*$', '') else p_cls end)
$$;

-- ทุกรายการแต้มของวิชาหนึ่ง (ภายในเท่านั้น)
create or replace function public.cr_pt_rows(p_subject uuid, p_student uuid default null)
returns table(sid uuid, at timestamptz, pts int, label text, kind text, ev bigint, status text, reward text, aid uuid)
language plpgsql stable security definer set search_path = public as $$
declare c jsonb; n int; today date := (now() at time zone 'Asia/Bangkok')::date; v_cls text[];
begin
  select cr_pt_cfg(settings), classes into c, v_cls from cr_subjects where id = p_subject;
  if c is null then return; end if;
  n := greatest(1, coalesce((c->>'streakN')::int, 5));
  if coalesce((c->>'on')::boolean, false) then
    -- ส่งตรงเวลา / ก่อนกำหนด (งานเก็บก่อน-หลังกลางภาค)
    return query
      select sc.student_id, coalesce(sc.submitted_at, sc.updated_at),
             case when a.due is not null and sc.submitted_at is not null and (sc.submitted_at at time zone 'Asia/Bangkok')::date < a.due
                  then (c->>'early')::int else (c->>'ontime')::int end,
             case when a.due is not null and sc.submitted_at is not null and (sc.submitted_at at time zone 'Asia/Bangkok')::date < a.due
                  then 'ส่ง ' || a.title || ' ก่อนกำหนด' else 'ส่ง ' || a.title || ' ตรงเวลา' end,
             'auto'::text, null::bigint, 'ok'::text, null::text, a.id
      from cr_scores sc join cr_assignments a on a.id = sc.assignment_id
      where a.subject_id = p_subject and a.type in ('pre','post') and sc.status = 'ok' and (p_student is null or sc.student_id = p_student);
    -- ProofQuiz เต็ม / ตั้งแต่ 80%
    return query
      select sc.student_id, coalesce(sc.submitted_at, sc.updated_at),
             case when sc.score >= a.max then (c->>'qFull')::int else (c->>'q80')::int end,
             'ProofQuiz ' || a.title || case when sc.score >= a.max then ' คะแนนเต็ม' else ' ได้ตั้งแต่ 80%' end,
             'auto'::text, null::bigint, 'ok'::text, null::text, a.id
      from cr_scores sc join cr_assignments a on a.id = sc.assignment_id
      where a.subject_id = p_subject and sc.note = 'ProofQuiz' and a.max > 0 and sc.score is not null and sc.score >= a.max * 0.8
        and (p_student is null or sc.student_id = p_student);
    -- ส่งตรงเวลาติดกันครบ N งาน (เรียงตามวันส่ง · ยกเว้นข้าม · ช้า/ขาด/เลยกำหนดยังไม่ส่ง = เริ่มนับใหม่ · ยังไม่ถึงกำหนด = ไม่นับ)
    return query
      with stu as (
        select st.id, st.cls from cr_students st
        where (p_student is null and st.active or st.id = p_student)
          and (cardinality(v_cls) = 0 or 'ทุกห้อง' = any(v_cls) or st.cls = any(v_cls) or cr_pt_grade(st.cls) = any(v_cls))
      ), seq as (
        select stu.id s, a.title, coalesce(sc.status, case when a.due is not null and a.due < today then 'missing' end) stt,
               coalesce(sc.submitted_at, sc.updated_at, (a.due::timestamp at time zone 'Asia/Bangkok')) t,
               row_number() over (partition by stu.id order by a.due nulls last, a.sort, a.created_at, a.id) rn
        from stu join cr_assignments a on a.subject_id = p_subject and a.type in ('pre','post')
             and (a.scope = 'all' or a.scope = stu.cls or a.scope = cr_pt_grade(stu.cls))
        left join cr_scores sc on sc.assignment_id = a.id and sc.student_id = stu.id
      ), f as (
        select *, sum(case when stt = 'ok' then 0 else 1 end) over (partition by s order by rn) grp
        from seq where stt is not null and stt <> 'excused'
      ), k as (
        select *, row_number() over (partition by s, grp order by rn) - case when grp = 0 then 0 else 1 end kk from f
      )
      select k.s, k.t, (c->>'streak')::int, 'ส่งตรงเวลาติดกันครบ ' || n || ' งาน (ถึง ' || k.title || ')', 'auto'::text, null::bigint, 'ok'::text, null::text, null::uuid
      from k where k.stt = 'ok' and k.kk > 0 and k.kk % n = 0 and (c->>'streak')::int <> 0;
  end if;
  -- ครูให้แต้ม + คำขอแลก (แสดงเสมอ แม้ปิดระบบแต้มภายหลัง)
  return query
    select e.student_id, e.at, e.pts,
           case when e.kind = 'award' then 'ครูให้แต้ม' || case when e.reason <> '' then ': ' || e.reason else '' end
                else case e.reward when 'bonus' then 'แลกคะแนนเสริม 1 คะแนน' when 'late' then 'แลกคูปองส่งช้าไม่หักคะแนน' else 'แลกคูปองสอบซ่อม ProofQuiz' end
                     || coalesce(' · ' || (select title from cr_assignments where id = e.assignment_id), '') end,
           e.kind, e.id, e.status, e.reward, e.assignment_id
    from cr_pt_events e where e.subject_id = p_subject and (p_student is null or e.student_id = p_student);
end $$;
revoke all on function public.cr_pt_rows(uuid, uuid) from public, anon, authenticated;

-- สรุปต่อคน: earned = แต้มสะสมทั้งหมด (ใช้จัดระดับบัตร) · spent = แลกแล้ว+รออนุมัติ · bal = คงเหลือ
create or replace function public.cr_pt_sum(p_subject uuid, p_student uuid default null)
returns table(sid uuid, earned int, spent int, bal int, bonus int)
language sql stable security definer set search_path = public as $$
  select r.sid,
         coalesce(sum(r.pts) filter (where r.pts > 0 and r.status = 'ok'), 0)::int,
         coalesce(-sum(r.pts) filter (where r.kind = 'redeem' and r.status in ('ok','pending')), 0)::int,
         (coalesce(sum(r.pts) filter (where r.status = 'ok' and r.kind <> 'redeem'), 0)
          + coalesce(sum(r.pts) filter (where r.kind = 'redeem' and r.status in ('ok','pending')), 0))::int,
         count(*) filter (where r.reward = 'bonus' and r.status = 'ok')::int
  from cr_pt_rows(p_subject, p_student) r group by r.sid
$$;
revoke all on function public.cr_pt_sum(uuid, uuid) from public, anon, authenticated;

-- ---------- ฝั่งครู ----------
-- ทุกวิชาของครู: กติกา, ยอดแต้มรายคน, คำขอรออนุมัติ, คะแนนเสริม/คูปองที่อนุมัติแล้ว (ให้สูตรเกรดใช้)
create or replace function public.cr_pt_teacher() returns json
language plpgsql stable security definer set search_path = public as $$
declare out jsonb := '{}'::jsonb; sj record;
begin
  if not cr_is_teacher() then raise exception 'AUTH'; end if;
  for sj in select id, settings from cr_subjects where teacher_id = auth.uid() and not archived loop
    out := out || jsonb_build_object(sj.id::text, jsonb_build_object(
      'cfg', cr_pt_cfg(sj.settings),
      'sum', coalesce((select jsonb_object_agg(st.code, jsonb_build_array(x.earned, x.spent, x.bal, x.bonus))
                       from cr_pt_sum(sj.id) x join cr_students st on st.id = x.sid), '{}'::jsonb),
      'pending', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'code', st.code, 'reward', e.reward, 'pts', -e.pts, 'aid', e.assignment_id,
                                   'at', to_char(e.at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI')) order by e.at)
                           from cr_pt_events e join cr_students st on st.id = e.student_id
                           where e.subject_id = sj.id and e.kind = 'redeem' and e.status = 'pending'), '[]'::jsonb),
      'cp', coalesce((select jsonb_agg(jsonb_build_array(st.code, e.assignment_id))
                      from cr_pt_events e join cr_students st on st.id = e.student_id
                      where e.subject_id = sj.id and e.reward = 'late' and e.status = 'ok' and e.assignment_id is not null), '[]'::jsonb)));
  end loop;
  return out;
end $$;
revoke all on function public.cr_pt_teacher() from public, anon;
grant execute on function public.cr_pt_teacher() to authenticated;

-- ประวัติแต้มของนักเรียน 1 คนในวิชาของครู
create or replace function public.cr_pt_history(p_subject uuid, p_code text) returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if not cr_owns_subject(p_subject) then raise exception 'AUTH'; end if;
  select id into v from cr_students where code = p_code;
  if v is null then return '[]'::json; end if;
  return coalesce((select json_agg(json_build_object('at', to_char(r.at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'), 'pts', r.pts, 'label', r.label,
                    'kind', r.kind, 'id', r.ev, 'st', r.status) order by r.at desc, r.ev desc nulls last)
                   from cr_pt_rows(p_subject, v) r), '[]'::json);
end $$;
revoke all on function public.cr_pt_history(uuid, text) from public, anon;
grant execute on function public.cr_pt_history(uuid, text) to authenticated;

-- ครูให้แต้มพิเศษ (หลายคนพร้อมกันได้) · ลบแต้มได้เพื่อแก้ที่ให้ผิด
create or replace function public.cr_pt_award(p_subject uuid, p_codes text[], p_pts int, p_reason text) returns bigint[]
language plpgsql security definer set search_path = public as $$
declare ids bigint[];
begin
  if not cr_owns_subject(p_subject) then raise exception 'AUTH'; end if;
  if p_pts is null or p_pts = 0 or p_pts < -500 or p_pts > 500 then raise exception 'แต้มต้องอยู่ระหว่าง -500 ถึง 500'; end if;
  with ins as (
    insert into cr_pt_events(subject_id, student_id, kind, pts, reason, by)
      select p_subject, st.id, 'award', p_pts, left(trim(coalesce(p_reason, '')), 120), auth.uid()
      from cr_students st where st.code = any(p_codes)
    returning id)
  select coalesce(array_agg(id), '{}') into ids from ins;
  return ids;   -- คืนเลขรายการ ไว้กด "ย้อนกลับ"
end $$;
revoke all on function public.cr_pt_award(uuid, text[], int, text) from public, anon;
grant execute on function public.cr_pt_award(uuid, text[], int, text) to authenticated;

create or replace function public.cr_pt_unaward(p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  select subject_id into s from cr_pt_events where id = p_id and kind = 'award';
  if s is null or not cr_owns_subject(s) then raise exception 'AUTH'; end if;
  delete from cr_pt_events where id = p_id;
  return true;
end $$;
revoke all on function public.cr_pt_unaward(bigint) from public, anon;
grant execute on function public.cr_pt_unaward(bigint) to authenticated;

-- อนุมัติ / ไม่อนุมัติ คำขอแลก (ทีละหลายรายการ) · ไม่อนุมัติ = คืนแต้ม · อนุมัติแล้วยกเลิกได้ (p_ok=false กับรายการ ok)
create or replace function public.cr_pt_decide(p_ids bigint[], p_ok boolean) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if exists(select 1 from cr_pt_events where id = any(p_ids) and not cr_owns_subject(subject_id)) then raise exception 'AUTH'; end if;
  update cr_pt_events set status = case when p_ok then 'ok' else 'rejected' end, decided_at = now(), by = auth.uid()
    where id = any(p_ids) and kind = 'redeem' and (status = 'pending' or (not p_ok and status = 'ok'));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.cr_pt_decide(bigint[], boolean) from public, anon;
grant execute on function public.cr_pt_decide(bigint[], boolean) to authenticated;

-- ---------- ฝั่งนักเรียน (เลขประจำตัว + PIN เหมือน cr_student_view) ----------
create or replace function public.cr_pt_auth(p_code text, p_pin text) returns uuid
language plpgsql security definer set search_path = public as $$
declare s cr_students; f cr_pin_fail;
begin
  p_code := trim(coalesce(p_code, '')); p_pin := trim(coalesce(p_pin, ''));
  select * into f from cr_pin_fail where code = p_code;
  if found and f.until is not null and f.until > now() then raise exception 'ใส่รหัสผิดหลายครั้ง ระบบพักไว้ 10 นาที แล้วค่อยลองใหม่'; end if;
  select * into s from cr_students where code = p_code and active;
  if not found or s.pin <> p_pin then
    insert into cr_pin_fail(code, n) values (p_code, 1)
      on conflict (code) do update set n = case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end,
        until = case when (case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end) >= 5
                     then now() + interval '10 minutes' else null end;
    raise exception 'PIN ไม่ถูกต้อง';
  end if;
  return s.id;
end $$;
revoke all on function public.cr_pt_auth(text, text) from public, anon, authenticated;

-- วิชาที่นักเรียนเรียน (ตรงกับ cr_student_view)
create or replace function public.cr_pt_my_subjects(p_sid uuid) returns setof cr_subjects
language sql stable security definer set search_path = public as $$
  select sj.* from cr_subjects sj, cr_students st
  where st.id = p_sid and not sj.archived
    and (cardinality(sj.classes) = 0 or 'ทุกห้อง' = any(sj.classes) or st.cls = any(sj.classes) or cr_pt_grade(st.cls) = any(sj.classes))
$$;
revoke all on function public.cr_pt_my_subjects(uuid) from public, anon, authenticated;

create or replace function public.cr_pt_me(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare v uuid; out jsonb := '[]'::jsonb; sj record; c jsonb; x record; v_cls text;
begin
  begin v := cr_pt_auth(p_code, p_pin); exception when others then return json_build_object('error', sqlerrm); end;
  select cls into v_cls from cr_students where id = v;
  for sj in select * from cr_pt_my_subjects(v) order by sort, created_at loop
    c := cr_pt_cfg(sj.settings);
    select * into x from cr_pt_sum(sj.id, v) limit 1;
    if not coalesce((c->>'on')::boolean, false) and coalesce(x.earned, 0) = 0 and coalesce(x.spent, 0) = 0 then continue; end if;
    out := out || jsonb_build_array(jsonb_build_object(
      'id', sj.id, 'code', sj.code, 'name', sj.name, 'on', coalesce((c->>'on')::boolean, false),
      'cfg', c - 'on', 'earned', coalesce(x.earned, 0), 'spent', coalesce(x.spent, 0), 'bal', coalesce(x.bal, 0), 'bonus', coalesce(x.bonus, 0),
      'pendingBonus', (select count(*) from cr_pt_events e where e.subject_id = sj.id and e.student_id = v and e.reward = 'bonus' and e.status = 'pending'),
      'cp', coalesce((select jsonb_agg(e.assignment_id) from cr_pt_events e where e.subject_id = sj.id and e.student_id = v and e.reward = 'late' and e.status = 'ok' and e.assignment_id is not null), '[]'::jsonb),
      'log', coalesce((select jsonb_agg(jsonb_build_object('id', r.ev, 'at', to_char(r.at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'), 'pts', r.pts, 'label', r.label, 'st', r.status, 'kind', r.kind)
                        order by r.at desc, r.ev desc nulls last) from (select * from cr_pt_rows(sj.id, v) order by at desc limit 60) r), '[]'::jsonb),
      -- งานที่ใช้คูปองได้
      'lateList', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title) order by a.due nulls last, a.sort)
                     from cr_assignments a join cr_scores sc on sc.assignment_id = a.id and sc.student_id = v
                     where a.subject_id = sj.id and sc.status = 'late' and a.late_policy <> 'none'
                       and not exists(select 1 from cr_pt_events e where e.student_id = v and e.assignment_id = a.id and e.reward = 'late' and e.status in ('ok','pending'))), '[]'::jsonb),
      'quizList', coalesce((select jsonb_agg(distinct jsonb_build_object('id', a.id, 'title', a.title))
                     from cr_assignments a join pq_links l on l.assignment_id = a.id
                     where a.subject_id = sj.id and (a.scope = 'all' or a.scope = v_cls or a.scope = cr_pt_grade(v_cls))
                       and not exists(select 1 from cr_pt_events e where e.student_id = v and e.assignment_id = a.id and e.reward = 'retake' and e.status = 'pending')), '[]'::jsonb)));
  end loop;
  return json_build_object('subjects', out);
end $$;
revoke all on function public.cr_pt_me(text, text) from public;
grant execute on function public.cr_pt_me(text, text) to anon, authenticated;

-- นักเรียนขอแลก (รอครูอนุมัติ) · ตรวจทุกเงื่อนไขที่ฐานข้อมูล
create or replace function public.cr_pt_redeem(p_code text, p_pin text, p_subject uuid, p_reward text, p_assignment uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare v uuid; c jsonb; x record; cost int; v_cls text;
begin
  begin v := cr_pt_auth(p_code, p_pin); exception when others then return json_build_object('error', sqlerrm); end;
  if not exists(select 1 from cr_pt_my_subjects(v) where id = p_subject) then return json_build_object('error', 'ไม่พบรายวิชานี้'); end if;
  select cr_pt_cfg(settings) into c from cr_subjects where id = p_subject;
  if not coalesce((c->>'on')::boolean, false) then return json_build_object('error', 'วิชานี้ปิดการแลกแต้มอยู่'); end if;
  if p_reward not in ('bonus','late','retake') then return json_build_object('error', 'ไม่รู้จักของรางวัลนี้'); end if;
  cost := (c->>(p_reward || 'Cost'))::int;
  if cost is null or cost <= 0 then return json_build_object('error', 'ครูยังไม่เปิดของรางวัลนี้'); end if;
  perform pg_advisory_xact_lock(hashtext('pt' || v::text));   -- กดรัวไม่ได้แลกเกิน
  select * into x from cr_pt_sum(p_subject, v) limit 1;
  if coalesce(x.bal, 0) < cost then return json_build_object('error', 'แต้มไม่พอ (ต้องใช้ ' || cost || ' แต้ม)'); end if;
  select cls into v_cls from cr_students where id = v;
  if p_reward = 'bonus' then
    if (select count(*) from cr_pt_events where subject_id = p_subject and student_id = v and reward = 'bonus' and status in ('ok','pending')) >= coalesce((c->>'bonusCap')::int, 5) then
      return json_build_object('error', 'แลกคะแนนเสริมครบ ' || coalesce((c->>'bonusCap')::int, 5) || ' คะแนนแล้ว'); end if;
    p_assignment := null;
  elsif p_reward = 'late' then
    if not exists(select 1 from cr_assignments a join cr_scores sc on sc.assignment_id = a.id and sc.student_id = v
                  where a.id = p_assignment and a.subject_id = p_subject and sc.status = 'late' and a.late_policy <> 'none') then
      return json_build_object('error', 'งานนี้ไม่ได้ส่งช้า ใช้คูปองไม่ได้'); end if;
    if exists(select 1 from cr_pt_events where student_id = v and assignment_id = p_assignment and reward = 'late' and status in ('ok','pending')) then
      return json_build_object('error', 'งานนี้ใช้คูปองไปแล้ว'); end if;
  else
    if not exists(select 1 from cr_assignments a join pq_links l on l.assignment_id = a.id where a.id = p_assignment and a.subject_id = p_subject
                  and (a.scope = 'all' or a.scope = v_cls or a.scope = cr_pt_grade(v_cls))) then
      return json_build_object('error', 'เลือกชุดสอบ ProofQuiz ที่จะใช้คูปอง'); end if;
    if exists(select 1 from cr_pt_events where student_id = v and assignment_id = p_assignment and reward = 'retake' and status = 'pending') then
      return json_build_object('error', 'ขอคูปองสอบซ่อมชุดนี้ไว้แล้ว รอครูอนุมัติ'); end if;
  end if;
  insert into cr_pt_events(subject_id, student_id, kind, pts, reward, assignment_id, status)
    values (p_subject, v, 'redeem', -cost, p_reward, p_assignment, 'pending');
  return json_build_object('ok', true);
end $$;
revoke all on function public.cr_pt_redeem(text, text, uuid, text, uuid) from public;
grant execute on function public.cr_pt_redeem(text, text, uuid, text, uuid) to anon, authenticated;

-- นักเรียนยกเลิกคำขอที่ยังรออนุมัติ (แต้มคืนทันที)
create or replace function public.cr_pt_cancel(p_code text, p_pin text, p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  begin v := cr_pt_auth(p_code, p_pin); exception when others then return json_build_object('error', sqlerrm); end;
  delete from cr_pt_events where id = p_id and student_id = v and kind = 'redeem' and status = 'pending';
  return json_build_object('ok', found);
end $$;
revoke all on function public.cr_pt_cancel(text, text, bigint) from public;
grant execute on function public.cr_pt_cancel(text, text, bigint) to anon, authenticated;

-- ---------- ProofQuiz: roster มี xa = {examId: จำนวนครั้งที่ทำเพิ่มได้จากคูปองสอบซ่อม} ----------
create or replace function public.pq_load(p_need jsonb) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  return json_build_object(
    'kv', coalesce((select json_object_agg(k, v) from pq_kv), '{}'::json),
    'summary', case when coalesce((p_need->>'summary')::boolean, true) then coalesce((select json_agg(data) from pq_summary), '[]'::json) end,
    'practice', case when coalesce((p_need->>'practice')::boolean, true) then coalesce((select json_agg(data order by at) from pq_practice), '[]'::json) end,
    'links', coalesce((select json_object_agg(l.exam_id, json_build_object('assignment', l.assignment_id, 'title', a.title, 'subject', sj.name, 'code', sj.code, 'type', a.type, 'max', a.max))
       from pq_links l join cr_assignments a on a.id = l.assignment_id join cr_subjects sj on sj.id = a.subject_id), '{}'::json),
    'attempts', coalesce((select json_agg(t.data order by t.exam_id, t.sid, t.no) from pq_attempts t
       where (t.exam_id, t.sid) in (select x->>'e', x->>'s' from jsonb_array_elements(coalesce(p_need->'attempts', '[]')) x)
          or t.sid in (select jsonb_array_elements_text(coalesce(p_need->'own', '[]')))
          or t.exam_id in (select jsonb_array_elements_text(coalesce(p_need->'exams', '[]')))), '[]'::json),
    'roster', coalesce((select json_agg(case when x.xa is null then r else r || jsonb_build_object('xa', x.xa) end order by s.cls, s.no, s.code)
       from cr_students s
       cross join lateral (select jsonb_build_object('sid', s.code, 'name', s.name, 'room', regexp_replace(s.cls, '^ม\.', ''), 'pin', '') r) rr(r)
       left join lateral (select jsonb_object_agg(q.exam_id, q.n) xa from (
           select l.exam_id, count(*) n from cr_pt_events e join pq_links l on l.assignment_id = e.assignment_id
           where e.student_id = s.id and e.reward = 'retake' and e.status = 'ok' group by l.exam_id) q) x on true
       where s.active and (p_need->>'roster' = 'all' or s.code in (select jsonb_array_elements_text(coalesce(p_need->'one', '[]'))))), '[]'::json)
  );
end $$;

-- ---------- Smart Learn: แจ้งทันทีเมื่อได้แต้ม (ครูให้แต้ม/อนุมัติคำขอ) · เพิ่ม pt/pn ในลายเซ็น ----------
create or replace function public.cr_student_stamp(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare s cr_students; f cr_pin_fail; v_t timestamptz; v_n int; v_last json; v_pt timestamptz; v_pn int;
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
    if s.id is null then return json_build_object('error', 'ไม่พบเลขประจำตัวนี้'); end if;
    return json_build_object('error', 'PIN ไม่ถูกต้อง');
  end if;
  select max(sc.updated_at), count(*) into v_t, v_n from cr_scores sc where sc.student_id = s.id;
  select json_build_object('a', a.id, 'title', a.title, 'subject', sj.name, 'score', sc.score, 'max', a.max, 'st', sc.status,
                           'at', (extract(epoch from sc.updated_at) * 1000)::bigint)
    into v_last
    from cr_scores sc join cr_assignments a on a.id = sc.assignment_id join cr_subjects sj on sj.id = a.subject_id
    where sc.student_id = s.id order by sc.updated_at desc limit 1;
  select max(coalesce(e.decided_at, e.at)), count(*) into v_pt, v_pn from cr_pt_events e where e.student_id = s.id;
  return json_build_object('t', coalesce((extract(epoch from v_t) * 1000)::bigint, 0), 'n', v_n, 'now', (extract(epoch from now()) * 1000)::bigint, 'last', v_last,
    'pt', coalesce((extract(epoch from v_pt) * 1000)::bigint, 0), 'pn', v_pn);
end $$;
revoke all on function public.cr_student_stamp(text, text) from public;
grant execute on function public.cr_student_stamp(text, text) to anon, authenticated;
