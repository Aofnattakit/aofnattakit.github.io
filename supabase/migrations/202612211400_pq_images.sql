-- ProofQuiz ชุดข้อสอบแบบภาพ: ที่เก็บภาพโจทย์/เฉลยแบบส่วนตัว
-- ไม่มี policy ให้ anon/authenticated · อ่านเขียนผ่าน Edge Function (service_role) เท่านั้น
-- นักเรียนเห็นภาพผ่านลิงก์ที่ลงชื่อไว้และหมดอายุเอง
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pq-img', 'pq-img', false, 1572864, array['image/jpeg','image/webp','image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
