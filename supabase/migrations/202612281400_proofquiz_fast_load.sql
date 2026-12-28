-- ProofQuiz เข้าระบบเร็วขึ้น: โหลดครั้งเดียวได้ครบ (28 ธ.ค. 69)
-- p_need เพิ่ม own:[sid] = ทุกครั้งที่ทำของนักเรียนคนนั้น · summary/practice:false = ไม่ส่งคะแนนรวม/ประวัติฝึก (ไม่ระบุ = ส่งเหมือนเดิม)
create index if not exists pq_attempts_sid on public.pq_attempts(sid);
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
    'roster', coalesce((select json_agg(json_build_object('sid', s.code, 'name', s.name, 'room', regexp_replace(s.cls, '^ม\.', ''), 'pin', '') order by s.cls, s.no, s.code)
       from cr_students s where s.active and (p_need->>'roster' = 'all' or s.code in (select jsonb_array_elements_text(coalesce(p_need->'one', '[]'))))), '[]'::json)
  );
end $$;
