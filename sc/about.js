/* ข้อมูลผู้พัฒนา BJ1 Smart Classroom (ใช้ร่วมทุกระบบ · ระบบใหม่ทุกระบบต้องใส่ด้วย)
   วิธีใช้:
     <script src="../sc/about.js?v=..."></script>
     ใส่ <span data-bj1-about="smartscore"></span> ตรงไหนก็ได้ (หน้าที่สร้างด้วย JS ก็ได้ ระบบเติมให้เอง)
     หรือเรียก BJ1About.open('smartscore') จากปุ่มเอง
   แก้ข้อมูลผู้พัฒนา/ประวัติรุ่น ที่ไฟล์นี้ไฟล์เดียว */
(function () {
  var DEV = {
    name: 'ครูนัฎฐกิตติ์ เพชรี',
    nick: 'ครูอ๊อฟ',
    rank: 'ครู วิทยฐานะครูชำนาญการพิเศษ',
    role: 'หัวหน้ากลุ่มสาระการเรียนรู้คณิตศาสตร์',
    school: 'โรงเรียนบรรหารแจ่มใสวิทยา ๑',
    area: 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาสุพรรณบุรี',
    email: 'kruaof.nattakit@gmail.com',
    portfolio: 'https://aofnattakit.github.io/',
    ai: 'ออกแบบ วางระบบ และทดสอบในห้องเรียนจริงโดยครูนัฎฐกิตติ์ เพชรี โดยใช้ AI (Claude ของ Anthropic) ช่วยเขียนโปรแกรม'
  };
  var SUITE = 'BJ1 Smart Classroom';
  var SYS = {
    smartscore: { name: 'BJ1 Smart Score', tag: 'Scan. Score. Succeed.', desc: 'ระบบสแกนส่งงานและติดตามภาระงานนักเรียน สำหรับครู',
      start: 'กันยายน 2569', log: [
        ['ก.ย. 2569', 'รุ่นแรก: ตรวจงานด้วย QR เก็บคะแนน คิดเกรด'],
        ['ธ.ค. 2569', 'รุ่น 3: ใช้จริงในห้องเรียน หลายรายวิชา หักส่งช้า จิตพิสัย'],
        ['14 ธ.ค. 2569', 'รุ่น 4: ฐานข้อมูลกลาง ครูในหมวดใช้ร่วมกัน เข้าด้วย Google'],
        ['15 ธ.ค. 2569', 'ใช้ชื่อ BJ1 Smart Score · จัดการรายชื่อห้อง · QR ในมือถือนักเรียน'],
        ['21 ธ.ค. 2569', 'นำเข้าการเข้าเรียนจาก STUMIS · คะแนน ProofQuiz เข้าอัตโนมัติ'],
        ['23 ธ.ค. 2569', 'ตรวจหลายงานในรอบเดียว · ปรับคะแนนทั้งห้อง · ตารางคะแนนรวมทุกงาน · กล้องสแกนเต็มจอ'],
        ['30 ธ.ค. 2569', 'ประวัติการส่งงาน: ใครส่งอะไร เมื่อไหร่ (กรองวัน/ห้อง/ชิ้นงาน · ดาวน์โหลด Excel) · แฟ้มนักเรียนรายคน (ผลการเรียน เวลาส่ง ประวัติ พิมพ์/PDF) · บัตรสะสมแต้ม: ตั้งกติกา อนุมัติแลก ให้แต้มด้วยการสแกนบัตร อันดับแต้ม · มือถือใช้ง่ายขึ้น: แถบเมนูล่างแบบแอป ปุ่มสแกนตรงกลาง'],
        ['30 ธ.ค. 2569 · 1.4', 'ตามงาน: สร้างข้อความงานค้างรายห้องส่ง LINE · ภาระงานรายห้อง: เห็นสัปดาห์ที่งานซ้อนกัน · ปุ่มติดตั้งแอป'],
        ['31 ธ.ค. 2569 · 1.5', 'ตรวจรูปงานที่นักเรียนถ่ายส่ง: กดคะแนนเร็ว รายข้อ หรือผ่าน/ให้แก้ · ส่งกลับแก้พร้อมเหตุผล'],
        ['31 ธ.ค. 2569 · 1.5.1', 'อนิเมชันเปิดแอป "สแกนใบงาน"']] },
    smartlearn: { name: 'BJ1 Smart Learn', tag: 'คะแนน · งานค้าง · ประกาศ', desc: 'แอปนักเรียน ดูคะแนน งานค้าง ผลสอบ และประกาศจากครูทุกวิชาในที่เดียว',
      start: 'ธันวาคม 2569', log: [
        ['ธ.ค. 2569', 'เริ่มจากหน้าทางลัดนักเรียน แล้วพัฒนาเป็นแอปนักเรียนบนฐานข้อมูลกลาง'],
        ['21 ธ.ค. 2569', 'แยกงานค้างส่งกับข้อสอบที่ยังไม่ได้สอบ · เห็นการเข้าเรียน'],
        ['28 ธ.ค. 2569', 'เข้าสู่ระบบครั้งเดียวใช้ได้ทั้ง Smart Learn และ ProofQuiz · เห็นข้อสอบทุกรอบของห้อง'],
        ['29 ธ.ค. 2569', 'ครูสแกนตรวจงานแล้ว มือถือนักเรียนเด้งแจ้งทันทีว่าได้กี่คะแนน (Android สั่นด้วย)'],
        ['30 ธ.ค. 2569', 'เห็นวันเวลาที่ส่งงาน/สอบแต่ละชิ้น · บัตรสะสมแต้มแบบบัตรเครดิต (เงิน/ทอง/แพลทินัม) แลกคะแนนเสริมและคูปอง'],
        ['30 ธ.ค. 2569 · 1.4', 'ลองคิดคะแนน: ใส่คะแนนสมมติของงานที่เหลือ · ปุ่มติดตั้งแอปลงเครื่อง · ไอคอนใหม่หมวกบัณฑิตสีส้ม · อนิเมชันเปิดแอป "โยนหมวก"'],
        ['31 ธ.ค. 2569 · 1.5', 'ถ่ายรูปส่งงาน ดูสถานะรอตรวจ และส่งใหม่เมื่อครูให้แก้']] },
    proofquiz: { name: 'ProofQuiz', tag: 'สอบหลังเรียนบนมือถือ', desc: 'ข้อสอบหลังเรียนบนมือถือ สุ่มโจทย์รายคน ตรวจจับการตอบเร็วผิดปกติหรือสงสัยใช้ตัวช่วย',
      start: 'พฤศจิกายน 2569', log: [
        ['พ.ย. 2569', 'ชุดแรก: ลำดับเลขคณิต · สุ่มโจทย์รายคน · แจ้งเตือนตอบเร็วผิดปกติ · หลายรอบสอบ จัดอันดับรายห้อง'],
        ['21 ธ.ค. 2569', 'ย้ายมาฐานข้อมูลกลาง ใช้ PIN เดียวกับ BJ1 · คะแนนเข้า Smart Score ทันที · ชุดข้อสอบจากภาพ PDF'],
        ['28 ธ.ค. 2569', 'หน้าคุมสอบบนมือถือ แยกห้อง ต่อเวลา เปิดสอบด่วน · ลดสัญญาณเตือนผิดพลาด']] },
    smartapps: { name: 'KruAof SmartApps', tag: 'ทางลัดทุกระบบ', desc: 'หน้าทางลัดรวมทุกระบบของครูและนักเรียน พร้อม QR และลิงก์ส่งเข้า LINE',
      start: 'ธันวาคม 2569', log: [
        ['ธ.ค. 2569', 'หน้าครูแบบ Nintendo Switch · ปักหมุด · จัดหมวดเอง · ธีมมืด · เต็มจอ'],
        ['15 ธ.ค. 2569', 'ทางลัดนักเรียนของครูทุกคน /go/?t='],
        ['30 ธ.ค. 2569', 'ศูนย์ติดตั้งแอป: ติดตั้ง SmartApps, Smart Score, Smart Learn และส่งวิธีติดตั้งให้นักเรียนทาง LINE · มือถือเต็มจอแบบใหม่ การ์ดใหญ่มีปุ่มลัดตรวจงาน/ตามงาน แถบเมนูลอยด้านล่าง']] }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var CSS =
    '.bj1ab-line{font-size:13px;line-height:1.6;opacity:.85;text-align:center}' +
    '.bj1ab-line button{background:none;border:0;padding:0 0 0 6px;font:inherit;color:inherit;text-decoration:underline;cursor:pointer}' +
    '#bj1ab{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:16px;background:rgba(5,15,25,.55);font-family:"IBM Plex Sans Thai",system-ui,sans-serif}' +
    '#bj1ab[hidden]{display:none}' +
    '#bj1ab .box{width:100%;max-width:460px;max-height:calc(100vh - 32px);overflow:auto;background:#fff;color:#14212b;border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    '#bj1ab .top{background:#0f3b2a;color:#fff;padding:20px 20px 16px;border-radius:20px 20px 0 0;position:relative}' +
    '#bj1ab .top small{display:block;color:#f2b21b;font-size:12px;letter-spacing:.02em}' +
    '#bj1ab .top b{display:block;font-family:Kanit,sans-serif;font-size:24px;line-height:1.2;margin:2px 0}' +
    '#bj1ab .top p{margin:4px 0 0;font-size:14px;color:#d6e6dd}' +
    '#bj1ab .x{position:absolute;top:12px;right:12px;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.15);color:#fff;font-size:18px;cursor:pointer}' +
    '#bj1ab .bd{padding:16px 20px 20px;display:flex;flex-direction:column;gap:14px;font-size:14.5px;line-height:1.6}' +
    '#bj1ab h4{margin:0 0 4px;font-size:13px;color:#5b6b76;font-weight:600}' +
    '#bj1ab .dev b{font-size:17px}#bj1ab .dev div{color:#34444f}' +
    '#bj1ab a{color:#0b6b64;font-weight:600;word-break:break-all}' +
    '#bj1ab .ai{background:#fff6dc;border-radius:12px;padding:10px 12px;font-size:13.5px}' +
    '#bj1ab ol{margin:0;padding:0;list-style:none;border-left:2px solid #d9e3e8;margin-left:6px}' +
    '#bj1ab li{position:relative;padding:0 0 8px 14px}#bj1ab li::before{content:"";position:absolute;left:-6px;top:7px;width:10px;height:10px;border-radius:50%;background:#1aa596}' +
    '#bj1ab li span{display:block;font-size:12px;color:#5b6b76}' +
    '#bj1ab .cp{font-size:12px;color:#5b6b76;text-align:center}';
  var st = document.createElement('style'); st.textContent = CSS; (document.head || document.documentElement).appendChild(st);
  function open(key) {
    var s = SYS[key] || SYS.smartscore, d = DEV;
    var el = document.getElementById('bj1ab');
    if (!el) { el = document.createElement('div'); el.id = 'bj1ab'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'เกี่ยวกับระบบ'); document.body.appendChild(el);
      el.addEventListener('click', function (e) { if (e.target === el || e.target.closest('.x')) close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); }); }
    el.innerHTML = '<div class="box"><div class="top"><small>' + esc(SUITE) + '</small><b>' + esc(s.name) + '</b><p>' + esc(s.desc) + '</p><button type="button" class="x" aria-label="ปิด">✕</button></div>' +
      '<div class="bd"><div class="dev"><h4>ผู้พัฒนา</h4><b>' + esc(d.name) + '</b> (' + esc(d.nick) + ')<div>' + esc(d.rank) + '<br>' + esc(d.role) + '<br>' + esc(d.school) + '<br>' + esc(d.area) + '</div></div>' +
      '<div><h4>ติดต่อ</h4>อีเมล <a href="mailto:' + esc(d.email) + '">' + esc(d.email) + '</a><br>แฟ้มผลงานครู <a href="' + esc(d.portfolio) + '" target="_blank" rel="noopener">' + esc(d.portfolio.replace(/^https:\/\//, '')) + '</a></div>' +
      '<div class="ai">' + esc(d.ai) + '</div>' +
      '<div><h4>ประวัติการพัฒนา (เริ่ม ' + esc(s.start) + ')</h4><ol>' + s.log.map(function (x) { return '<li><span>' + esc(x[0]) + '</span>' + esc(x[1]) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="cp">© 2569 ' + esc(d.name) + ' · ' + esc(d.school) + '<br>นวัตกรรมในชุด ' + esc(SUITE) + '</div></div></div>';
    el.hidden = false; var x = el.querySelector('.x'); if (x) x.focus();
  }
  function close() { var el = document.getElementById('bj1ab'); if (el) el.hidden = true; }
  function line(key) {
    return '<span class="bj1ab-line">พัฒนาโดย ' + esc(DEV.name) + ' · ' + esc(DEV.school) + '<button type="button" onclick="BJ1About.open(\'' + esc(key) + '\')">ⓘ เกี่ยวกับระบบ</button></span>';
  }
  function fill(root) {
    (root || document).querySelectorAll('[data-bj1-about]:not([data-bj1-done])').forEach(function (n) {
      n.setAttribute('data-bj1-done', '1'); if (n.tagName === 'BUTTON' || n.tagName === 'A') { n.addEventListener('click', function (e) { e.preventDefault(); open(n.getAttribute('data-bj1-about')); }); return; }
      n.innerHTML = line(n.getAttribute('data-bj1-about'));
    });
  }
  window.BJ1About = { open: open, close: close, line: line, dev: DEV, systems: SYS };
  function start() { fill(); new MutationObserver(function () { fill(); }).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
