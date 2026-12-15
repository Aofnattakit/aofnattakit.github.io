-- สถานะคำขอเข้าใช้และครู (ปิดบังอีเมล)
select 'teacher' kind, left(email,3)||'***@'||split_part(email,'@',2) email, active::text st, created_at from public.cr_teachers
union all
select 'request', left(email,3)||'***@'||split_part(email,'@',2), status, created_at from public.cr_requests
union all
select 'page', slug, '', updated_at from public.cr_pages
order by 4;
-- @@
select left(u.email,3) who, count(s.id) sessions, max(s.created_at) last_login, max(s.refreshed_at) last_refresh
from auth.users u left join auth.sessions s on s.user_id=u.id group by 1;
