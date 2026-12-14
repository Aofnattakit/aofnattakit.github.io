-- ดูว่าในฐานข้อมูลมีตารางอะไรบ้าง (ไม่แก้ข้อมูล)
select table_schema, table_name,
  (select count(*) from information_schema.columns c where c.table_schema=t.table_schema and c.table_name=t.table_name) as cols
from information_schema.tables t
where table_schema in ('public') order by 1,2;
-- @@
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns where table_schema='public' order by table_name, ordinal_position;
-- @@
select schemaname, tablename, policyname, cmd, roles::text, qual, with_check from pg_policies where schemaname='public' order by tablename;
-- @@
select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) args, p.prosecdef
from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 2;
-- @@
select relname, n_live_tup from pg_stat_user_tables where schemaname='public' order by 1;
