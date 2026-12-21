-- รายวิชาและชิ้นงานทั้งหมด (ชื่อวิชา/ห้อง/ชื่อชิ้นงาน · ไม่มีข้อมูลรายคน) ใช้วางแผนย้าย ProofQuiz
select t.name as teacher, s.code, s.name, s.term, array_to_string(s.classes, ',') as classes, s.archived,
  (select count(*) from public.cr_assignments a where a.subject_id = s.id) as assignments
from public.cr_subjects s join public.cr_teachers t on t.id = s.teacher_id order by t.name, s.sort, s.name;
-- @@
select s.name as subject, a.title, a.type, a.max, a.scope, a.due, (select count(*) from public.cr_scores x where x.assignment_id = a.id) as scored
from public.cr_assignments a join public.cr_subjects s on s.id = a.subject_id order by s.name, a.sort, a.created_at;
-- @@
select cls, count(*) as students from public.cr_students where active group by cls order by cls;
