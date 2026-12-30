/* ทดสอบว่า BJ1 Smart Learn คิดคะแนนตรงกับ BJ1 Smart Score
   รันในหน้า smartscore/index.html (ใช้ฟังก์ชันจริงของ Smart Score) แล้วเทียบกับ SLGrade.build จาก sc/grade-core.js
   ใช้ข้อมูลสุ่มหลายร้อยชุด ครอบคลุม: ส่งแล้ว/ส่งช้า/ขาดส่ง/ยกเว้น/ยังไม่ตรวจ, หักแบบ % / คงที่ / ไม่หัก, งานทุกคน/ห้อง/ทั้งชั้น,
   คิดแบบรวมจริง/เทียบสัดส่วน, การเข้าเรียน, คะแนนเสริม + คูปองส่งช้า (บัตรสะสมแต้ม)
   และเทียบ 3 ทาง: มุมนักเรียนใน Smart Score · Smart Learn · มุมครู (ข้อมูลจาก cr_my_data + cr_pt_teacher) */
window.__parity = function (N, seed) {
  var s = seed || 1; function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function day(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function gen() {
    var cls = pick(['ม.5/7', 'ม.3/11', 'ม.1-2', 'ม.6/2']), grade = cls.split(/[\/\-]/)[0];
    var subjects = [], ns = 1 + Math.floor(rnd() * 3);
    for (var k = 0; k < ns; k++) {
      var as = [], sc = {}, na = Math.floor(rnd() * 12), att = [];
      for (var i = 0; i < na; i++) {
        var id = 'a' + k + '_' + i, due = rnd() < 0.15 ? '' : day(Math.floor(rnd() * 60) - 40);
        as.push({ id: id, title: 'งาน ' + i, type: pick(['pre', 'pre', 'post', 'mid', 'final']), max: pick([0, 1, 5, 10, 20, 30]), scope: pick(['all', 'all', cls, grade]),
          due: due, dueTime: rnd() < 0.3 ? pick(['08:30', '16:00', '23:59']) : '', latePolicy: rnd() < 0.2 ? 'none' : '' });
        var r = rnd();
        if (r < 0.2) continue;
        var st = pick(['ok', 'ok', 'late', 'missing', 'excused']);
        var score = st === 'missing' || st === 'excused' ? (rnd() < 0.3 ? 3 : null) : (rnd() < 0.1 ? null : Math.round(rnd() * 30 * 2) / 2);
        sc[id] = { score: score, st: st, at: due && rnd() < 0.9 ? due + 'T' + pick(['07:00', '12:00', '23:00']) + ':00+07:00' : (rnd() < 0.5 ? day(Math.floor(rnd() * 20) - 10) + 'T10:00:00+07:00' : null), note: '' };
      }
      var nAtt = Math.floor(rnd() * 25);
      for (var j = 0; j < nAtt; j++) att.push({ date: day(-j), period: String(1 + (j % 4)), st: pick(['p', 'p', 'p', 'l', 'a', 'e']) });
      var settings = rnd() < 0.15 ? {} : { calc: pick(['raw', 'scale']), pPre: pick([20, 25, 30]), pMid: pick([0, 20]), pPost: pick([20, 25]), pFinal: pick([20, 30]), pAtt: pick([0, 10]),
        behLate: pick([0, 0.5, 1]), late: { mode: pick(['percent', 'fixed', 'none']), perDay: pick([5, 10, 20]), cap: pick([30, 50, 100]), fixed: pick([1, 2, 3]) },
        cutoffs: [{ g: '4', min: 80 }, { g: '3.5', min: 75 }, { g: '3', min: 70 }, { g: '2.5', min: 65 }, { g: '2', min: 60 }, { g: '1.5', min: 55 }, { g: '1', min: 50 }] };
      if (rnd() < 0.5) settings.pts = rnd() < 0.3 ? {} : { on: true, bonusCap: pick([0, 1, 3, 5, 10, '']) };
      var bonus = rnd() < 0.5 ? Math.floor(rnd() * 8) : 0, cp = Object.keys(sc).filter(function (id) { return rnd() < (sc[id].st === 'late' ? 0.6 : 0.1); });
      subjects.push({ id: 'S' + k, code: 'C' + k, name: 'วิชา ' + k, year: '2569', term: '2', teacher: 'ครู ' + k, settings: settings, assignments: as, scores: sc, att: att, bonus: bonus, cp: cp });
    }
    return { student: { code: '1' + Math.floor(rnd() * 99999), name: 'นักเรียน ทดสอบ', cls: cls, no: 3 }, subjects: subjects };
  }
  /* ฝั่ง Smart Score: ทำเหมือน renderMe + renderDash ทุกขั้น */
  function viaSmartScore(view) {
    var saved = DB, keep = window.__cs, out = [];
    try {
      DB = normDB(stuView(view)); var stu = DB.allS[0];
      (view.subjects || []).forEach(function (x) {
        window.__cs = String(x.id); var g = computeGrade(stu), all = assignsFor(stu);
        var todo = all.filter(function (a) { var r = recOf(stu.id, a.id); return !isDone(r) && !(r && r.st === 'excused'); }).map(function (a) { return a.id; });
        out.push({ total: g.total, wsum: g.wsum, pct: g.pct, grade: g.grade, sofar: g.sofar, raw: g.raw, parts: JSON.stringify(g.parts), next: JSON.stringify(nextGrade(g)),
          att: JSON.stringify(attStats(stu)), items: all.map(function (a) { var r = recOf(stu.id, a.id), e = effScore(a, r), has = r && (r.score != null || r.st === 'missing');
            return [a.id, has ? e.got : null, latePct(a, r), !!(r && r.st === 'late' && r.score != null && e.got !== Number(r.score))].join('|'); }).join(','), todo: todo.sort().join(',') });
      });
    } finally { DB = saved; window.__cs = keep; }
    return out;
  }
  /* ฝั่งครู: แปลงเป็นรูปแบบ cr_my_data + cr_pt_teacher แล้วใช้ buildDB เหมือนตอนครูเปิดแอป */
  function viaTeacher(view) {
    var saved = DB, keep = window.__cs, kS = SID, kC = SCODE, kA = ASUBJ, kP = PT, kM = ME, out = [], st = view.student, U = 'u-' + st.code;
    var raw = { me: ME, students: [{ id: U, code: st.code, name: st.name, cls: st.cls, no: st.no, pin: '' }], subjects: [], assignments: [], scores: [], att: [], log: [], pt: {} };
    view.subjects.forEach(function (x) {
      raw.subjects.push({ id: x.id, code: x.code, name: x.name, term: x.term, classes: [st.cls], settings: x.settings || {} });
      x.assignments.forEach(function (a) { raw.assignments.push({ id: a.id, subject_id: x.id, title: a.title, type: a.type, max: a.max, scope: a.scope, due: a.due || null, due_time: a.dueTime, late_policy: a.latePolicy }); });
      Object.keys(x.scores).forEach(function (aid) { var r = x.scores[aid]; raw.scores.push({ s: U, a: aid, score: r.score, st: r.st, at: r.at ? String(r.at).replace('T', ' ').slice(0, 16) : '', note: r.note }); });
      x.att.forEach(function (r) { raw.att.push({ s: U, subj: x.id, date: r.date, cls: st.cls, period: r.period, st: r.st }); });
      var sm = {}; sm[st.code] = [0, 0, 0, x.bonus || 0];
      raw.pt[x.id] = { sum: sm, cp: (x.cp || []).map(function (aid) { return [st.code, aid]; }) };
    });
    try {
      DB = normDB(buildDB(raw)); DB.allS = DB.allS.map(normStudent); var stu = DB.allS[0];   // เหมือน applyData
      view.subjects.forEach(function (x) {
        window.__cs = String(x.id); var g = computeGrade(stu), all = assignsFor(stu);
        out.push({ total: g.total, pct: g.pct, grade: g.grade, parts: JSON.stringify(g.parts),
          items: all.map(function (a) { var r = recOf(stu.id, a.id), e = effScore(a, r); return [a.id, e.got, latePct(a, r)].join('|'); }).join(',') });
      });
    } finally { DB = saved; window.__cs = keep; SID = kS; SCODE = kC; ASUBJ = kA; PT = kP; ME = kM; }
    return out;
  }
  function viaLearn(view) {
    return SLGrade.build(view).subjects.map(function (s) {
      var g = s.g;
      return { total: g.total, wsum: g.wsum, pct: g.pct, grade: g.grade, sofar: g.sofar, raw: g.raw, parts: JSON.stringify(g.parts), next: JSON.stringify(s.next), att: JSON.stringify(s.att),
        items: s.items.map(function (it) { return [it.a.id, it.got, it.latePct, it.pen].join('|'); }).join(','),
        todo: s.items.filter(function (it) { return !it.done && !(it.r && it.r.st === 'excused'); }).map(function (it) { return it.a.id; }).sort().join(',') };
    });
  }
  window.__gen = gen; window.__vt = viaTeacher; window.__vl = viaLearn;
  var bad = [], cases = { late: 0, missing: 0, excused: 0, gradeScope: 0, nullScore: 0, bonusUsed: 0, couponUsed: 0 };
  for (var n = 0; n < N; n++) {
    var v = gen();
    v.subjects.forEach(function (x) { Object.keys(x.scores).forEach(function (k) { var r = x.scores[k]; if (r.st === 'late') cases.late++; if (r.st === 'missing') cases.missing++; if (r.st === 'excused') cases.excused++; if (r.score == null) cases.nullScore++; });
      x.assignments.forEach(function (a) { if (a.scope !== 'all' && a.scope.indexOf('/') < 0 && a.scope.indexOf('-') < 0) cases.gradeScope++; }); });
    var L = viaLearn(v), A = JSON.stringify(viaSmartScore(v)), Bv = JSON.stringify(L);
    L.forEach(function (x) { var p = JSON.parse(x.parts); if (p.bonus && p.bonus.pts > 0) cases.bonusUsed++; });
    v.subjects.forEach(function (x) { (x.cp || []).forEach(function (aid) { if (x.scores[aid] && x.scores[aid].st === 'late') cases.couponUsed++; }); });
    if (A !== Bv) bad.push({ n: n, smartScore: A.slice(0, 600), learn: Bv.slice(0, 600) });
    var T = JSON.stringify(viaTeacher(v)), Lt = JSON.stringify(L.map(function (x) { return { total: x.total, pct: x.pct, grade: x.grade, parts: x.parts, items: x.items === '' ? '' : x.items.split(',').map(function (y) { return y.split('|').slice(0, 3).map(function (z) { return z === '' ? '0' : z; }).join('|'); }).join(',').replace(/^$/, '') }; }));
    if (T !== Lt) bad.push({ n: n, teacher: T.slice(0, 600), learn: Lt.slice(0, 600) });
  }
  return { tested: N, mismatches: bad.length, first: bad[0] || null, cases: cases };
};
