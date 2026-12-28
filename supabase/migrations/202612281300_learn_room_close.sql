-- BJ1 Smart Learn: เวลาปิดและสถานะของข้อสอบตามห้องของนักเรียน (ครูต่อเวลา/ปิดเฉพาะห้องใน ProofQuiz) (28 ธ.ค. 69)
-- ต่างจาก 202612281200 เฉพาะช่อง status และ closeAt ของ exams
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
    -- ข้อสอบ ProofQuiz ของห้องนักเรียนคนนี้ทุกรอบ (ผูกชิ้นงานหรือไม่ก็ได้) · รอบไม่ผูกที่ปิดแล้วส่งย้อนหลัง 14 วัน
    -- รอบที่ไม่ได้เลือกห้อง: เฉพาะชั้นของชุดข้อสอบ (เงื่อนไขเดียวกับ canSee ใน ProofQuiz)
    'exams', coalesce((
      select json_agg(json_build_object('assignment', l.assignment_id, 'examId', r->>'examId', 'title', r->>'title', 'status', case when coalesce(r->'roomOff', '[]'::jsonb) ? regexp_replace(s.cls, '^ม\.', '') then 'closed' else r->>'status' end,
          'openAt', coalesce((r->>'openAt')::numeric, 0), 'closeAt', coalesce((r->'roomClose'->>regexp_replace(s.cls, '^ม\.', ''))::numeric, (r->>'closeAt')::numeric, 0), 'retake', coalesce(r->>'retakeOf', '') <> '',
          'grade', (regexp_match(s.cls, '(\d+)'))[1],
          'done', exists (select 1 from pq_summary su where su.exam_id = r->>'examId' and su.sid = s.code)))
      from pq_kv kv cross join lateral jsonb_array_elements(kv.v) r left join pq_links l on l.exam_id = r->>'examId'
      where kv.k = 'rounds' and jsonb_typeof(kv.v) = 'array'
        and case when jsonb_array_length(coalesce(r->'sids', '[]'::jsonb)) > 0 then (r->'sids') ? s.code
                 when jsonb_array_length(coalesce(r->'rooms', '[]'::jsonb)) > 0 then (r->'rooms') ? regexp_replace(s.cls, '^ม\.', '')
                 else coalesce((select (regexp_match(x->>'code', '"grade"\s*:\s*"ม\.(\d+)'))[1]
                                  from pq_kv ks cross join lateral jsonb_array_elements(ks.v) x
                                  where ks.k = 'sets' and jsonb_typeof(ks.v) = 'array' and x->>'id' = r->>'setId' limit 1),
                               (regexp_match(r->>'setId', '^M(\d)'))[1], '') = (regexp_match(s.cls, '(\d+)'))[1] end
        and (l.assignment_id is not null or r->>'status' = 'open'
             or (r->>'status' = 'scheduled' and coalesce((r->>'closeAt')::numeric, 0) > extract(epoch from now() - interval '14 days') * 1000))), '[]'::json),
    -- หน้าทางลัดของครูที่สอนนักเรียนคนนี้
    'pages', coalesce((
      select json_agg(json_build_object('slug', p.slug, 'title', p.title, 'teacher', t.name, 'links', p.links) order by t.name)
      from cr_pages p join cr_teachers t on t.id = p.teacher_id and t.active
      where exists (select 1 from cr_subjects y where y.teacher_id = p.teacher_id and not y.archived and cr_cls_match(s.cls, y.classes))), '[]'::json)
  ) into out;
  return out;
end $$;
