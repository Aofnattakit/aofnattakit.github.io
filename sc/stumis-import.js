/* อ่านไฟล์ "รายงานการเช็คชื่อ" จาก STUMIS (.xls ที่จริงเป็น HTML) → ข้อมูลการเข้าเรียนสำหรับ BJ1
   ใช้ใน Smart Score › เข้าเรียน › นำเข้าจาก STUMIS (และใช้ทดสอบใน Node)
   เครื่องหมาย: /=มา (p) · (ข)=ขาด (a) · (ห)=หนีเรียน → ขาด (a) · (ล)=ลา (e) · (ก)=กิจกรรม → ลา (e) · (ส)=สาย (l) */
(function (root) {
  var MON = { 'ม.ค.': 1, 'ก.พ.': 2, 'มี.ค.': 3, 'เม.ย.': 4, 'พ.ค.': 5, 'มิ.ย.': 6, 'ก.ค.': 7, 'ส.ค.': 8, 'ก.ย.': 9, 'ต.ค.': 10, 'พ.ย.': 11, 'ธ.ค.': 12 };
  var MARK = { '/': 'p', '(ข)': 'a', '(ห)': 'a', '(ล)': 'e', '(ก)': 'e', '(ส)': 'l' };
  function txt(h) { return String(h).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }).replace(/\s+/g, ' ').trim(); }
  function rows(html) { return (String(html).match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []).map(function (r) { return (r.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || []).map(txt); }); }
  function thDate(s) {
    var m = /(\d{1,2})\s*([ก-๙]{1,3}\.[ก-๙]{1,2}\.?)\s*(\d{4})/.exec(s); if (!m) return '';
    var mo = MON[m[2].replace(/\.?$/, '.')]; if (!mo) return '';
    var y = +m[3] - 543; return y + '-' + String(mo).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
  }
  function parse(html, name) {
    var R = rows(html), out = { file: name || '', code: '', subject: '', cls: '', term: '', year: '', dates: [], students: [], rows: [], problems: [] };
    var head = (R.find(function (r) { return r.length && /รหัสวิชา/.test(r.join(' ')); }) || []).join(' ');
    var m;
    if ((m = /รหัสวิชา\s*([^\s]+)/.exec(head))) out.code = m[1];
    if ((m = /รายวิชา\s*(.+?)\s*รหัสวิชา/.exec(head))) out.subject = m[1].trim();
    if ((m = /ชั้น\s*(ม\.\s*\d+\s*\/\s*\d+)/.exec(head))) out.cls = m[1].replace(/\s+/g, '');
    if ((m = /ภาคเรียนที่\s*(\d)/.exec(head))) out.term = m[1];
    if ((m = /ปีการศึกษา\s*(\d{4})/.exec(head))) out.year = m[1];
    var hi = R.findIndex(function (r) { return r[1] === 'รหัสนักเรียน'; });
    if (hi < 0) { out.problems.push('ไม่พบตารางรายชื่อ (หัวคอลัมน์ "รหัสนักเรียน")'); return out; }
    var H = R[hi], cols = [];
    for (var c = 3; c < H.length; c++) { var d = thDate(H[c]); if (!d) break; cols.push({ c: c, date: d }); }
    if (!cols.length) out.problems.push('ไม่พบวันที่เช็คชื่อในหัวตาราง');
    var seen = {}; cols.forEach(function (x) { seen[x.date] = (seen[x.date] || 0) + 1; x.period = String(seen[x.date]); });
    out.dates = cols.map(function (x) { return { date: x.date, period: x.period }; });
    var unknown = {};
    for (var i = hi + 1; i < R.length; i++) {
      var r = R[i]; if (!/^\d+$/.test(r[0] || '') || !/^\w+$/.test(r[1] || '')) continue;
      var st = { code: r[1], name: r[2] || '', no: +r[0], p: 0, l: 0, a: 0, e: 0 };
      cols.forEach(function (x) {
        var v = (r[x.c] || '').replace(/\s+/g, ''); if (!v) return;
        var k = MARK[v]; if (!k) { unknown[v] = 1; return; }
        st[k]++; out.rows.push({ code: st.code, date: x.date, period: x.period, st: k });
      });
      out.students.push(st);
    }
    var u = Object.keys(unknown); if (u.length) out.problems.push('เครื่องหมายที่ไม่รู้จัก (ข้ามไป): ' + u.join(' '));
    if (!out.code) out.problems.push('ไม่พบรหัสวิชาในหัวรายงาน');
    if (!out.cls) out.problems.push('ไม่พบชื่อห้องในหัวรายงาน');
    return out;
  }
  root.STUMIS = { parse: parse, thDate: thDate, MARK: MARK };
  if (typeof module !== 'undefined') module.exports = root.STUMIS;
})(typeof window !== 'undefined' ? window : globalThis);
