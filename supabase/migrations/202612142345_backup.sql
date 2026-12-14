-- สำรองข้อมูลทุกคืน: Apps Script ในบัญชี Google ของครูเรียกฟังก์ชันนี้ด้วยกุญแจลับ แล้วเก็บไฟล์ลง Drive
-- เก็บเฉพาะค่าแฮชของกุญแจ (ตัวกุญแจจริงอยู่ใน Apps Script ของครูเท่านั้น)
insert into public.cr_config(k, v) values ('backup_key_sha256', 'd644986f8b1aa149fc5b3c60b78d498adf26cc9ba007c3bae8d69fe0f969540f')
  on conflict (k) do update set v = excluded.v;

create or replace function public.cr_backup_dump(p_key text) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if p_key is null or encode(sha256(convert_to(p_key, 'UTF8')), 'hex') <> (select v from cr_config where k = 'backup_key_sha256') then
    raise exception 'กุญแจสำรองข้อมูลไม่ถูกต้อง';
  end if;
  return json_build_object(
    'at', to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'),
    'teachers', coalesce((select json_agg(json_build_object('id', id, 'email', email, 'name', name, 'is_admin', is_admin, 'active', active)) from cr_teachers), '[]'),
    'students', coalesce((select json_agg(json_build_object('id', id, 'code', code, 'name', name, 'cls', cls, 'no', no, 'pin', pin, 'active', active) order by cls, no, code) from cr_students), '[]'),
    'subjects', coalesce((select json_agg(s order by s.created_at) from cr_subjects s), '[]'),
    'assignments', coalesce((select json_agg(a order by a.subject_id, a.sort, a.created_at) from cr_assignments a), '[]'),
    'scores', coalesce((select json_agg(json_build_object('assignment_id', assignment_id, 'student_id', student_id, 'score', score, 'status', status,
        'submitted_at', to_char(submitted_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'), 'note', note)) from cr_scores), '[]'),
    'attendance', coalesce((select json_agg(t) from cr_attendance t), '[]')
  );
end $$;
revoke all on function public.cr_backup_dump(text) from public;
grant execute on function public.cr_backup_dump(text) to anon;
