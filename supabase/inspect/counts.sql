select (select count(*) from public.cr_teachers) teachers, (select count(*) from public.cr_subjects) subjects,
 (select count(*) from public.cr_students) students, (select count(*) from public.cr_assignments) assignments,
 (select count(*) from public.cr_scores) scores, (select count(*) from public.cr_attendance) attendance;
-- @@
select s.name, s.code, s.term, array_to_string(s.classes, ',') classes, (select count(*) from public.cr_assignments a where a.subject_id = s.id) asg, s.created_at
from public.cr_subjects s order by s.created_at;
