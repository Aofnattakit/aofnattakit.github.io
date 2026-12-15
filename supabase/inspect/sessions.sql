-- ตรวจอาการ "ต้องเข้าระบบทุกครั้ง": จำนวนครั้งที่เข้าระบบ/ต่ออายุ (ไม่แสดงอีเมล)
select left(u.email,3) as who, count(distinct s.id) as sessions, min(s.created_at) first_login, max(s.created_at) last_login,
  max(s.refreshed_at) last_refresh, max(s.not_after) not_after
from auth.users u left join auth.sessions s on s.user_id = u.id group by 1 order by 1;
-- @@
select left(u.email,3) as who, count(*) tokens, count(*) filter (where rt.revoked) revoked, max(rt.updated_at) last_update
from auth.refresh_tokens rt join auth.users u on u.id::text = rt.user_id group by 1;
-- @@
select payload->>'action' as action, count(*), max(created_at) from auth.audit_log_entries
where created_at > now() - interval '2 days' group by 1 order by 3 desc;
