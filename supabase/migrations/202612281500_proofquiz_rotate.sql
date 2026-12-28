-- ProofQuiz: การหมุนจอเคยถูกนับเป็น "แบ่งจอ" (28 ธ.ค. 69) → ตัดคะแนนความเสี่ยงส่วนนี้ออกจากผลที่ส่งแล้ว
-- ไม่แตะคะแนนสอบ · เก็บค่าเดิมไว้ใน data.riskOld / data.flagsOld · รันซ้ำได้ไม่เปลี่ยนซ้ำ
with x as (
  select a.exam_id, a.sid, a.no,
    least(100, coalesce((select sum((f->>'pts')::int) from jsonb_array_elements(a.data->'flags') f where f->>'code' <> 'split'), 0)) r,
    (select jsonb_agg(case when f->>'code' = 'split' then jsonb_build_object('code', 'turn', 'pts', 0, 'text', 'หน้าจอเปลี่ยนขนาด (อาจเป็นการหมุนจอ ไม่นับเป็นความเสี่ยง)') else f end) from jsonb_array_elements(a.data->'flags') f) fl
  from pq_attempts a
  where a.data->>'status' = 'done' and jsonb_typeof(a.data->'flags') = 'array' and a.data->'flags' @> '[{"code":"split"}]')
update pq_attempts a set data = a.data || jsonb_build_object('riskOld', a.data->'risk', 'flagsOld', a.data->'flags', 'risk', x.r, 'riskLevel', case when x.r >= 45 then 'high' when x.r >= 20 then 'watch' else 'low' end, 'flags', x.fl)
from x where a.exam_id = x.exam_id and a.sid = x.sid and a.no = x.no;
with m as (select exam_id, sid, max(coalesce((data->>'risk')::int, 0)) r from pq_attempts where data->>'status' = 'done' group by 1, 2 having bool_or(data ? 'riskOld'))
update pq_summary s set data = s.data || jsonb_build_object('maxRisk', m.r, 'riskLevel', case when m.r >= 45 then 'high' when m.r >= 20 then 'watch' else 'low' end)
from m where m.exam_id = s.exam_id and m.sid = s.sid;
