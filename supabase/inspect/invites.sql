-- ดูสถานะการเชิญครู (ปิดบังอีเมลบางส่วน เพราะ log ของ GitHub เป็นสาธารณะ)
select 'invite' kind, left(email,3)||'***@'||split_part(email,'@',2) email, created_at from public.cr_invites
union all
select 'teacher', left(email,3)||'***@'||split_part(email,'@',2), created_at from public.cr_teachers
union all
select 'signed_in_not_teacher', left(u.email,3)||'***@'||split_part(u.email,'@',2), u.created_at from auth.users u
  where not exists (select 1 from public.cr_teachers t where t.id=u.id) and u.created_at > now() - interval '2 days'
order by 3;
