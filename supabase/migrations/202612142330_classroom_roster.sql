-- ห้องเรียนกลาง รอบ 2: จำว่าใครเพิ่มนักเรียน (รายชื่อในหน้าครู = นักเรียนในห้องที่สอน + ที่ตัวเองเพิ่ม)
alter table public.cr_students add column if not exists created_by uuid default auth.uid();
create index if not exists cr_students_created_by on public.cr_students(created_by);

-- ข้อมูลทั้งหมดของครูที่เข้าระบบ ในการเรียกครั้งเดียว (ไม่ติดเพดาน 1,000 แถวของ API)
-- security invoker = ใช้กฎ RLS ของครูคนนั้น (เห็นเฉพาะของตัวเอง)
create or replace function public.cr_my_data() returns json
language plpgsql stable security invoker set search_path = public as $$
declare uid uuid := auth.uid(); v_subs uuid[]; v_cls text[];
begin
  if not cr_is_teacher() then raise exception 'AUTH'; end if;
  select coalesce(array_agg(id), '{}'), coalesce(array_agg(distinct c) filter (where c is not null), '{}')
    into v_subs, v_cls
    from cr_subjects s left join lateral unnest(s.classes) c on true
    where s.teacher_id = uid and not s.archived;
  return json_build_object(
    'me', (select row_to_json(t) from cr_teachers t where t.id = uid),
    'subjects', coalesce((select json_agg(s order by s.sort, s.created_at) from cr_subjects s where s.teacher_id = uid and not s.archived), '[]'),
    'assignments', coalesce((select json_agg(a order by a.sort, a.created_at) from cr_assignments a where a.subject_id = any(v_subs)), '[]'),
    'students', coalesce((select json_agg(json_build_object('id', st.id, 'code', st.code, 'name', st.name, 'cls', st.cls, 'no', st.no, 'pin', st.pin) order by st.cls, st.no, st.code)
        from cr_students st where st.active and (cr_cls_match(st.cls, v_cls) or st.created_by = uid)), '[]'),
    'scores', coalesce((select json_agg(json_build_object('a', sc.assignment_id, 's', sc.student_id, 'score', sc.score, 'st', sc.status,
        'at', to_char(sc.submitted_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'), 'note', sc.note))
        from cr_scores sc join cr_assignments a on a.id = sc.assignment_id where a.subject_id = any(v_subs)), '[]'),
    'att', coalesce((select json_agg(json_build_object('subj', at.subject_id, 'date', at.date, 'period', at.period, 'cls', at.cls, 's', at.student_id, 'st', at.st))
        from cr_attendance at where at.subject_id = any(v_subs)), '[]'),
    'log', coalesce((select json_agg(l) from (select to_char(at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI') as time, act, student_id, assignment_id, from_v, to_v, note
        from cr_log where subject_id = any(v_subs) order by at desc limit 300) l), '[]')
  );
end $$;
revoke all on function public.cr_my_data() from public, anon;
grant execute on function public.cr_my_data() to authenticated;

-- ห้องที่สอนระบุได้ทั้งห้อง (ม.3/1) และทั้งระดับชั้น (ม.3) เหมือน ScoreSnap เดิม
create or replace function public.cr_cls_match(p_cls text, p_classes text[]) returns boolean
language sql immutable as $$ select p_cls = any(p_classes) or split_part(p_cls, '/', 1) = any(p_classes) $$;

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
      where not sj.archived and t.active and cr_cls_match(s.cls, sj.classes)), '[]'::json)
  ) into out;
  return out;
end $$;

create or replace function public.cr_class_load(p_cls text, p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not cr_is_teacher() then raise exception 'สำหรับครูเท่านั้น'; end if;
  return coalesce((
    select json_agg(json_build_object('due', a.due, 'title', a.title, 'subject', sj.name, 'code', sj.code,
                                      'teacher', t.name, 'mine', sj.teacher_id = auth.uid()) order by a.due, sj.name)
    from cr_assignments a join cr_subjects sj on sj.id = a.subject_id join cr_teachers t on t.id = sj.teacher_id
    where not sj.archived and t.active and cr_cls_match(p_cls, sj.classes) and (a.scope = 'all' or a.scope = p_cls)
      and a.due between p_from and p_to), '[]'::json);
end $$;

create or replace function public.cr_reset_pin(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare np text := lpad((floor(random() * 9000) + 1000)::int::text, 4, '0'); s cr_students;
begin
  select * into s from cr_students where code = p_code;
  if not found then raise exception 'ไม่พบเลขประจำตัวนี้'; end if;
  if not (cr_is_admin() or exists(select 1 from cr_subjects where teacher_id = auth.uid() and not archived and cr_cls_match(s.cls, classes))) then
    raise exception 'เปลี่ยน PIN ได้เฉพาะนักเรียนในห้องที่สอน';
  end if;
  update cr_students set pin = np where id = s.id;
  delete from cr_pin_fail where code = p_code;
  return np;
end $$;
