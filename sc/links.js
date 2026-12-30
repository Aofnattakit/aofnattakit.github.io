/* KruAof SmartApps — ลิงก์ทุกระบบ แก้ที่ไฟล์นี้ที่เดียว หน้า /kru (ครู) และ /go (นักเรียน) จะเปลี่ยนตาม
   student = ปุ่มในหน้านักเรียน (BJ1 Smart Learn /go/ · คะแนน/งานค้างอยู่ในแอปแล้ว ไม่ต้องมีปุ่ม Smart Score) · teach = การเรียนการสอน · support = สนับสนุนงานโรงเรียน · occasional = ต่อท้ายแถวสนับสนุน
   เรียงจากใช้บ่อยไปน้อย (ปุ่มท้ายแถวต้องปัดถึงจะเห็น)
   เพิ่มระบบใหม่: คัดลอกบรรทัด { ... }, มา 1 บรรทัด แล้วแก้ชื่อ/ลิงก์
   soon:true = ยังไม่เปิดใช้ (ปุ่มเป็นสีจาง)
   pin:true = ปักหมุดไว้หน้าสุดของแถวบนเป็นค่าเริ่มต้น (ครูปักหมุด/จัดหมวดหมู่เองได้ในหน้าทางลัด › ✏️ จัดหมวดหมู่)
   hero:true = การ์ดใหญ่ใบแรกของหน้าครู (มีได้ 1 ปุ่ม ไม่แสดงซ้ำในแท็บ) · acts = ปุ่มลัดในการ์ดใหญ่
   color = สีปุ่ม: forest gold teal indigo sky rose orange brown plum */
window.LINKS = {
  studentUrl: "https://aofnattakit.github.io/go/",
  student: [
    { color: "indigo", emoji: "📝", name: "ProofQuiz", sub: "สอบหลังเรียน", url: "https://aofnattakit.github.io/exam/" },
    { color: "plum", emoji: "🤖", name: "MathMentor AI", sub: "ผู้ช่วยเรียน AI", url: "", soon: true }
  ],
  teach: [
    { color: "teal", emoji: "📷", name: "BJ1 Smart Score", sub: "ตรวจงาน · สมุดคะแนน", url: "https://aofnattakit.github.io/smartscore/", hint: "ตรวจงาน · สมุดคะแนน", hero: true,
      acts: [{ emoji: "📷", name: "ตรวจงาน", url: "https://aofnattakit.github.io/smartscore/#scan" }, { emoji: "📣", name: "ตามงาน", url: "https://aofnattakit.github.io/smartscore/#follow" }] },
    { color: "indigo", emoji: "📝", name: "ProofQuiz · หน้าครู", sub: "จัดรอบสอบ · ดูผล", url: "https://aofnattakit.github.io/exam/#teacher" },
    { color: "sky", emoji: "🖥️", name: "ProofQuiz · จอหน้าห้อง", sub: "ฉายรหัสเริ่มสอบ", url: "https://aofnattakit.github.io/exam/#screen" },
    { color: "plum", emoji: "🤖", name: "MathMentor AI", sub: "ผู้ช่วยสอน AI · งานวิจัย", url: "", soon: true },
    { color: "gold", emoji: "💡", name: "ศูนย์ควบคุม", sub: "แผนงาน · ไอเดียทุกระบบ", url: "https://claude.ai/artifact/HMfYcNTZbGn6Mdd1BNjaMQ" },
  ],
  support: [
    { color: "orange", emoji: "🪑", name: "แบบสำรวจโต๊ะ–เก้าอี้", sub: "ภาคเรียนที่ 2/2569", url: "https://aofnattakit.github.io/desk2569" },
    { color: "rose", emoji: "🏆", name: "แข่งขันศิลปหัตถกรรม ครั้งที่ 74", sub: "สำรวจผู้รับผิดชอบ · คณิตศาสตร์", url: "https://claude.ai/artifact/HShQN8cofnen4tn1akRuDU" },
    { color: "forest", emoji: "🏅", name: "แฟ้มผลงานครู", sub: "ผลงานวิชาชีพครู", url: "https://aofnattakit.github.io/", pin: true }
  ],
  occasional: [
    { color: "teal", emoji: "🗂️", name: "ระบบตรวจงานเดิม (สำรอง)", sub: "รุ่น 3 · Google Sheet", url: "https://aofnattakit.github.io/scoresnap/" },
    { color: "brown", emoji: "📋", name: "แบบประเมินรายวิชา", sub: "ยุวกาชาด รุ่น 757", url: "https://aofnattakit.github.io/eval757/" }
  ]
};
