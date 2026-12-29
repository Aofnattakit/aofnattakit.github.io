-- BJ1 Smart Learn: รู้ทันทีเมื่อครูสแกนตรวจงาน (29 ธ.ค. 69)
-- แอปนักเรียนที่เปิดอยู่ถามฟังก์ชันเล็กนี้ทุกไม่กี่วินาที (เบากว่า cr_student_view มาก)
-- คืนลายเซ็นคะแนน (เวลาแก้ล่าสุด + จำนวน) และรายการล่าสุด เพื่อเด้งแจ้ง/สั่น แล้วค่อยโหลดข้อมูลเต็ม
create or replace function public.cr_student_stamp(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public as $$
declare s cr_students; f cr_pin_fail; v_t timestamptz; v_n int; v_last json;
begin
  p_code := trim(coalesce(p_code, '')); p_pin := trim(coalesce(p_pin, ''));
  select * into f from cr_pin_fail where code = p_code;
  if found and f.until is not null and f.until > now() then
    return json_build_object('error', 'ใส่รหัสผิดหลายครั้ง ระบบพักไว้ 10 นาที แล้วค่อยลองใหม่');
  end if;
  select * into s from cr_students where code = p_code and active;
  if not found or s.pin <> p_pin then
    insert into cr_pin_fail(code, n) values (p_code, 1)
      on conflict (code) do update set n = case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end,
        until = case when (case when cr_pin_fail.until is not null and cr_pin_fail.until <= now() then 1 else cr_pin_fail.n + 1 end) >= 5
                     then now() + interval '10 minutes' else null end;
    if s.id is null then return json_build_object('error', 'ไม่พบเลขประจำตัวนี้'); end if;
    return json_build_object('error', 'PIN ไม่ถูกต้อง');
  end if;
  select max(sc.updated_at), count(*) into v_t, v_n from cr_scores sc where sc.student_id = s.id;
  select json_build_object('a', a.id, 'title', a.title, 'subject', sj.name, 'score', sc.score, 'max', a.max, 'st', sc.status,
                           'at', (extract(epoch from sc.updated_at) * 1000)::bigint)
    into v_last
    from cr_scores sc join cr_assignments a on a.id = sc.assignment_id join cr_subjects sj on sj.id = a.subject_id
    where sc.student_id = s.id order by sc.updated_at desc limit 1;
  return json_build_object('t', coalesce((extract(epoch from v_t) * 1000)::bigint, 0), 'n', v_n, 'now', (extract(epoch from now()) * 1000)::bigint, 'last', v_last);
end $$;
revoke all on function public.cr_student_stamp(text, text) from public;
grant execute on function public.cr_student_stamp(text, text) to anon, authenticated;
