-- ตรวจชิ้นงานที่สั่ง "ทั้งชั้น" (เช่น ม.5) ว่านักเรียนเห็นในมุมนักเรียนหรือไม่ · แสดงเฉพาะตัวเลขรวม ไม่มีชื่อ/คะแนนรายคน
select case when a.scope = 'all' then 'ทุกคน' when a.scope like '%/%' or a.scope like '%-%' then 'รายห้อง' else 'ทั้งชั้น' end as kind,
  count(distinct a.id) as assignments,
  count(sc.*) as score_records
from public.cr_assignments a left join public.cr_scores sc on sc.assignment_id = a.id
group by 1 order by 1;
-- @@
select a.scope, sj.name as subject, a.title, a.type, a.max, (select count(*) from public.cr_scores x where x.assignment_id = a.id) as score_records
from public.cr_assignments a join public.cr_subjects sj on sj.id = a.subject_id
where a.scope <> 'all' and a.scope not like '%/%' and a.scope not like '%-%'
order by sj.name, a.sort;
