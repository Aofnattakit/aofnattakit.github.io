-- ตรวจข้อมูล ProofQuiz บนฐานข้อมูลกลาง (ตัวเลขรวมเท่านั้น ไม่มีชื่อ/คะแนนรายคน)
select (select count(*) from public.pq_attempts) attempts, (select count(*) from public.pq_summary) summary, (select count(*) from public.pq_practice) practice,
  (select jsonb_array_length(v) from public.pq_kv where k = 'rounds') rounds, (select v->>'rosterLocked' from public.pq_kv where k = 'settings') roster_locked,
  (select count(*) from public.pq_summary s where not exists (select 1 from public.cr_students x where x.code = s.sid)) not_in_roster;
-- @@
select a.title, sj.name subject, count(sc.*) filter (where sc.note = 'ProofQuiz') proofquiz_scores, round(avg(sc.score) filter (where sc.note = 'ProofQuiz'), 2) avg_score
from public.pq_links l join public.cr_assignments a on a.id = l.assignment_id join public.cr_subjects sj on sj.id = a.subject_id
left join public.cr_scores sc on sc.assignment_id = a.id group by a.title, sj.name order by 1;
-- @@
select l.exam_id, count(s.*) summary_rows, round(avg((s.data->>'score')::numeric), 2) avg_score from public.pq_links l left join public.pq_summary s on s.exam_id = l.exam_id group by l.exam_id order by 1;
