-- ProofQuiz: ปรับคะแนนความเสี่ยงของครั้งที่ส่งแล้วให้ตรงกับเกณฑ์ใหม่ใน computeRisk (28 ธ.ค. 69)
-- หมุนจอ/ออกเต็มจอ/เปิดหน้าใหม่ = 0 · ออกสั้น 2-5 วินาที 2 ครั้งแรก = 0 · กดค้าง 2 ครั้งแรก = 0 · ตอบเร็วโดยไม่เคยออกนอกหน้า ไม่เกิน 8
-- ไม่แตะคะแนนสอบ · เก็บค่าเดิมไว้ใน riskOld / flagsOld · ทำเฉพาะแถวที่ยังไม่เคยปรับ
with c as (
  select a.exam_id, a.sid, a.no, a.data,
    (select count(*) from jsonb_array_elements(coalesce(a.data->'events','[]')) e where e->>'t' = 'away' and (e->>'ms')::numeric >= 5000)::int al,
    (select count(*) from jsonb_array_elements(coalesce(a.data->'events','[]')) e where e->>'t' = 'away' and (e->>'ms')::numeric >= 2000 and (e->>'ms')::numeric < 5000)::int ab,
    (select count(*) from jsonb_array_elements(coalesce(a.data->'events','[]')) e where e->>'t' = 'longpress')::int lp,
    (select count(*) from jsonb_array_elements(coalesce(a.data->'events','[]')) e where e->>'t' in ('copy','select'))::int cp
  from pq_attempts a
  where a.data->>'status' = 'done' and jsonb_typeof(a.data->'flags') = 'array' and jsonb_array_length(a.data->'flags') > 0 and not a.data ? 'riskOld'),
f as (
  select c.exam_id, c.sid, c.no, jsonb_agg(case x.f->>'code'
      when 'split' then jsonb_build_object('code', 'turn', 'pts', 0, 'text', 'หน้าจอเปลี่ยนขนาด (อาจเป็นการหมุนจอ ไม่นับเป็นความเสี่ยง)')
      when 'fs' then x.f || '{"pts":0}' when 'resume' then x.f || '{"pts":0}'
      when 'away' then x.f || jsonb_build_object('pts', least(30, al * 8 + greatest(0, ab - 2) * 4))
      when 'copy' then x.f || jsonb_build_object('pts', least(15, (cp + greatest(0, lp - 2)) * 5))
      when 'fast' then x.f || jsonb_build_object('pts', case when al + ab > 0 then (x.f->>'pts')::int else least(8, (x.f->>'pts')::int) end)
      else x.f end order by x.i) fl
  from c cross join lateral jsonb_array_elements(c.data->'flags') with ordinality x(f, i) group by 1, 2, 3),
r as (select f.*, least(100, (select sum((z->>'pts')::int) from jsonb_array_elements(f.fl) z))::int n from f)
update pq_attempts a set data = a.data || jsonb_build_object('riskOld', a.data->'risk', 'flagsOld', a.data->'flags', 'risk', r.n, 'riskLevel', case when r.n >= 45 then 'high' when r.n >= 20 then 'watch' else 'low' end, 'flags', r.fl)
from r where a.exam_id = r.exam_id and a.sid = r.sid and a.no = r.no and a.data->'flags' is distinct from r.fl;
with m as (select exam_id, sid, max(coalesce((data->>'risk')::int, 0)) r from pq_attempts where data->>'status' = 'done' group by 1, 2 having bool_or(data ? 'riskOld'))
update pq_summary s set data = s.data || jsonb_build_object('maxRisk', m.r, 'riskLevel', case when m.r >= 45 then 'high' when m.r >= 20 then 'watch' else 'low' end)
from m where m.exam_id = s.exam_id and m.sid = s.sid;
