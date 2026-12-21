/* ทดสอบว่า BJ1 Smart Learn คิดคะแนนตรงกับ BJ1 Smart Score
   รันในหน้า smartscore/index.html (ใช้ฟังก์ชันจริงของ Smart Score) แล้วเทียบกับ SLGrade.build จาก sc/grade-core.js
   ใช้ข้อมูลสุ่มหลายร้อยชุด ครอบคลุม: ส่งแล้ว/ส่งช้า/ขาดส่ง/ยกเว้น/ยังไม่ตรวจ, หักแบบ % / คงที่ / ไม่หัก, งานทุกคน/ห้อง/ทั้งชั้น,
   คิดแบบรวมจริง/เทียบสัดส่วน, การเข้าเรียน */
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
      subjects.push({ id: 'S' + k, code: 'C' + k, name: 'วิชา ' + k, year: '2569', term: '2', teacher: 'ครู ' + k, settings: settings, assignments: as, scores: sc, att: att });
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
  function viaLearn(view) {
    return SLGrade.build(view).subjects.map(function (s) {
      var g = s.g;
      return { total: g.total, wsum: g.wsum, pct: g.pct, grade: g.grade, sofar: g.sofar, raw: g.raw, parts: JSON.stringify(g.parts), next: JSON.stringify(s.next), att: JSON.stringify(s.att),
        items: s.items.map(function (it) { return [it.a.id, it.got, it.latePct, it.pen].join('|'); }).join(','),
        todo: s.items.filter(function (it) { return !it.done && !(it.r && it.r.st === 'excused'); }).map(function (it) { return it.a.id; }).sort().join(',') };
    });
  }
  var bad = [], cases = { late: 0, missing: 0, excused: 0, gradeScope: 0, nullScore: 0 };
  for (var n = 0; n < N; n++) {
    var v = gen();
    v.subjects.forEach(function (x) { Object.keys(x.scores).forEach(function (k) { var r = x.scores[k]; if (r.st === 'late') cases.late++; if (r.st === 'missing') cases.missing++; if (r.st === 'excused') cases.excused++; if (r.score == null) cases.nullScore++; });
      x.assignments.forEach(function (a) { if (a.scope !== 'all' && a.scope.indexOf('/') < 0 && a.scope.indexOf('-') < 0) cases.gradeScope++; }); });
    var A = JSON.stringify(viaSmartScore(v)), Bv = JSON.stringify(viaLearn(v));
    if (A !== Bv) bad.push({ n: n, smartScore: A.slice(0, 600), learn: Bv.slice(0, 600) });
  }
  return { tested: N, mismatches: bad.length, first: bad[0] || null, cases: cases };
};
