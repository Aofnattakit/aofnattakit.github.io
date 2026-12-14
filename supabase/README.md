# ฐานข้อมูลกลาง (Supabase · Tokyo · owwrfnqrvjxpaidphwcp)

โปรเจ็กต์เดียวกับ MathMentor AI — **ห้ามแก้/ลบตารางของ MathMentor** (profiles, lessons, tests, questions, question_keys, attempts, chat_logs ฯลฯ)

- `migrations/` ไฟล์ SQL ตั้งชื่อ `YYYYMMDDHHMM_ชื่อ.sql` push ขึ้น main แล้ว GitHub Actions รันให้เอง (ครั้งเดียวต่อไฟล์)
- `inspect/` คำสั่งดูข้อมูล (อ่านอย่างเดียว) กดรันจากแท็บ Actions › supabase › Run workflow
- กุญแจ: GitHub secret `SUPABASE_ACCESS_TOKEN` (ครูสร้างเอง ไม่ส่งในแชต)
