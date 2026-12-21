/* แปลงไฟล์ Google Sheet เดิมของ ProofQuiz (.xlsx) เป็นข้อมูลสำหรับนำเข้าฐานข้อมูลกลาง
   ใช้ในหน้าครู ProofQuiz › ตั้งค่า › นำเข้าข้อมูลเดิม (และใช้ทดสอบใน Node)
   sheets = { ชื่อแท็บ: [[แถว 1], [แถว 2], ...] } */
(function (root) {
  function json(v) { try { return v ? JSON.parse(String(v)) : null; } catch (e) { return null; } }
  function col(rows, name) { return rows && rows[0] ? rows[0].indexOf(name) : -1; }
  function thDate(v) { var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/.exec(String(v || '')); return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() : 0; }
  function parse(sheets) {
    var out = { settings: {}, rounds: [], sets: [], attempts: [], summary: [], practice: [], problems: [] };
    var st = sheets['ตั้งค่า'] || [];
    st.slice(1).forEach(function (r) { if (r[0]) out.settings[String(r[0])] = r[1] == null ? '' : String(r[1]); });
    var rs = sheets['ตารางสอบ'] || [], jr = col(rs, 'JSON (ห้ามแก้)');
    rs.slice(1).forEach(function (r) { var j = json(r[jr]); if (j && j.examId) out.rounds.push(j); else if (r[0]) out.problems.push('ตารางสอบ: อ่านรอบ ' + r[0] + ' ไม่ได้'); });
    var ks = sheets['คลังข้อสอบ'] || [];
    ks.slice(1).forEach(function (r) { if (r[0] && r[5]) out.sets.push({ id: String(r[0]), grade: String(r[1] || ''), chapter: String(r[2] || ''), title: String(r[3] || ''), code: String(r[5]), added: thDate(r[4]) }); });
    Object.keys(sheets).forEach(function (name) {
      if (name.indexOf('ผล ') !== 0) return;
      var rows = sheets[name], c = col(rows, 'JSON (ห้ามแก้)');
      rows.slice(1).forEach(function (r) { var j = json(r[c]); if (j && j.examId && j.sid != null) { j.sid = String(j.sid); out.attempts.push(j); } else if (r[1]) out.problems.push(name + ': อ่านแถวของ ' + r[1] + ' ไม่ได้'); });
    });
    var gb = sheets['สมุดคะแนน'] || [], cg = col(gb, 'JSON (ห้ามแก้)');
    gb.slice(1).forEach(function (r) { var j = json(r[cg]); if (j && j.examId) { j.sid = String(j.sid); out.summary.push(j); } });
    var pr = sheets['บันทึกการฝึก'] || [], cp = col(pr, 'JSON (ห้ามแก้)');
    pr.slice(1).forEach(function (r) { var j = json(r[cp]); if (j && j.sid != null) { j.sid = String(j.sid); out.practice.push(j); } });
    return out;
  }
  root.PQImport = { parse: parse };
  if (typeof module !== 'undefined') module.exports = root.PQImport;
})(typeof window !== 'undefined' ? window : globalThis);
