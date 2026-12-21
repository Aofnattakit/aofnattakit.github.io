-- นำเข้าการเข้าเรียนจากรายงาน STUMIS ของโรงเรียน (21 ธ.ค. 69)
-- ครูเลือกไฟล์ใน Smart Score › เข้าเรียน › นำเข้าจาก STUMIS · แทนที่การเข้าเรียนทั้งหมดของ "วิชา + ห้อง" นั้นในครั้งเดียว (ทำทั้งหมดหรือไม่ทำเลย)
create or replace function public.cr_att_import(p_subject uuid, p_cls text, p_rows jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not cr_owns_subject(p_subject) then raise exception 'ไม่ใช่รายวิชาของครู'; end if;
  if coalesce(trim(p_cls), '') = '' then raise exception 'ไม่พบชื่อห้อง'; end if;
  delete from cr_attendance where subject_id = p_subject and cls = p_cls;
  insert into cr_attendance(subject_id, date, period, student_id, cls, st)
    select p_subject, (r->>'date')::date, coalesce(r->>'period', ''), s.id, p_cls, r->>'st'
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r
    join cr_students s on s.code = r->>'code' and s.active
    where r->>'st' in ('p', 'l', 'a', 'e')
    on conflict do nothing;
  get diagnostics n = row_count;
  return json_build_object('ok', true, 'n', n);
end $$;
revoke all on function public.cr_att_import(uuid, text, jsonb) from public, anon;
grant execute on function public.cr_att_import(uuid, text, jsonb) to authenticated;
