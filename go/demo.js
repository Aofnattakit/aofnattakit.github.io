/* ข้อมูลตัวอย่างสำหรับเดโม BJ1 Smart Learn (ไม่ใช่ข้อมูลจริง) · รูปแบบเดียวกับผลของ cr_student_view
   เปิดใช้เมื่อหน้าเว็บตั้ง window.SL_DEMO_ON = true ก่อนโหลดไฟล์นี้ */
(function () {
  if (!window.SL_DEMO_ON) return;
  function day(n) { var d = new Date(); d.setDate(d.getDate() + n); var p = function (x) { return String(x).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function at(n, h) { return day(n) + 'T' + (h || '10:00') + ':00+07:00'; }
  function att(n) { var o = [], st = 'ppppppplppppappppepp'; for (var i = 0; i < n; i++) o.push({ date: day(-n * 2 + i * 2), period: String(1 + (i % 3)), st: st[i % st.length] }); return o; }
  window.SL_DEMO = {
    code: '57001', pin: '1111',
    view: function () {
      return {
        student: { code: '57001', name: 'เด็กหญิงพิมพ์ชนก ใจดี', cls: 'ม.5/7', no: 12 },
        subjects: [
          { id: 'S-MATH', code: 'ค32201', name: 'คณิตศาสตร์เพิ่มเติม 3', year: '2569', term: '2', teacher: 'ครูนัฎฐกิตติ์ เพชรี',
            settings: { calc: 'raw', pPre: 25, pMid: 20, pPost: 25, pFinal: 20, pAtt: 10, behLate: 0.5, late: { mode: 'percent', perDay: 10, cap: 50, fixed: 2 },
              cutoffs: [{ g: '4', min: 80 }, { g: '3.5', min: 75 }, { g: '3', min: 70 }, { g: '2.5', min: 65 }, { g: '2', min: 60 }, { g: '1.5', min: 55 }, { g: '1', min: 50 }] },
            assignments: [
              { id: 'm1', title: 'แบบฝึกหัด 1.1 ลำดับเลขคณิต', type: 'pre', max: 5, scope: 'all', due: day(-30), dueTime: '', latePolicy: '' },
              { id: 'm2', title: 'แบบฝึกหัด 1.2 ลำดับเรขาคณิต', type: 'pre', max: 5, scope: 'all', due: day(-24), dueTime: '', latePolicy: '' },
              { id: 'm3', title: 'ProofQuiz ลำดับเลขคณิต', type: 'pre', max: 5, scope: 'ม.5', due: day(-20), dueTime: '', latePolicy: 'none' },
              { id: 'm4', title: 'ใบงานอนุกรมเลขคณิต', type: 'pre', max: 5, scope: 'all', due: day(-6), dueTime: '', latePolicy: '' },
              { id: 'm5', title: 'สอบกลางภาค', type: 'mid', max: 20, scope: 'all', due: day(-14), dueTime: '', latePolicy: '' },
              { id: 'm6', title: 'โครงงานเซ้งปวย (ความน่าจะเป็น)', type: 'post', max: 10, scope: 'ม.5/7', due: day(2), dueTime: '16:00', latePolicy: '' },
              { id: 'm7', title: 'แบบฝึกหัด 2.1 อนุกรมเรขาคณิต', type: 'post', max: 5, scope: 'all', due: day(9), dueTime: '', latePolicy: '' },
              { id: 'm8', title: 'ProofQuiz อนุกรมเลขคณิต', type: 'post', max: 5, scope: 'all', due: '', dueTime: '', latePolicy: '' },
              { id: 'm9', title: 'ProofQuiz อนุกรมเรขาคณิต', type: 'post', max: 5, scope: 'all', due: '', dueTime: '', latePolicy: '' },
              { id: 'm10', title: 'สอบปลายภาค', type: 'final', max: 20, scope: 'all', due: day(40), dueTime: '', latePolicy: '' }
            ],
            scores: {
              m1: { score: 5, st: 'ok', at: at(-31), note: '' },
              m2: { score: 4, st: 'late', at: at(-22), note: '' },
              m3: { score: 4, st: 'ok', at: at(-20, '09:10'), note: '' },
              m4: { score: null, st: 'missing', at: null, note: '' },
              m5: { score: 16, st: 'ok', at: at(-14), note: '' }
            },
            att: att(18) },
          { id: 'S-PHY', code: 'ว32202', name: 'ฟิสิกส์ 3', year: '2569', term: '2', teacher: 'ครูตัวอย่าง วิทยา',
            settings: { calc: 'scale', pPre: 30, pMid: 20, pPost: 20, pFinal: 20, pAtt: 10, behLate: 0.5, late: { mode: 'fixed', perDay: 10, cap: 50, fixed: 2 },
              cutoffs: [{ g: '4', min: 80 }, { g: '3.5', min: 75 }, { g: '3', min: 70 }, { g: '2.5', min: 65 }, { g: '2', min: 60 }, { g: '1.5', min: 55 }, { g: '1', min: 50 }] },
            assignments: [
              { id: 'p1', title: 'รายงานการทดลองการเคลื่อนที่', type: 'pre', max: 10, scope: 'all', due: day(-18), dueTime: '', latePolicy: '' },
              { id: 'p2', title: 'แบบฝึกหัดโมเมนตัม', type: 'pre', max: 10, scope: 'all', due: day(-9), dueTime: '', latePolicy: '' },
              { id: 'p3', title: 'สอบย่อยงานและพลังงาน', type: 'pre', max: 10, scope: 'all', due: day(-3), dueTime: '', latePolicy: '' },
              { id: 'p4', title: 'สอบกลางภาค', type: 'mid', max: 30, scope: 'all', due: day(-12), dueTime: '', latePolicy: '' },
              { id: 'p5', title: 'ProofQuiz งานและพลังงาน', type: 'pre', max: 5, scope: 'all', due: '', dueTime: '', latePolicy: '' }
            ],
            scores: {
              p1: { score: 9, st: 'ok', at: at(-19), note: '' },
              p2: { score: 8, st: 'late', at: at(-8), note: '' },
              p3: { score: null, st: 'excused', at: null, note: 'ลาป่วย' },
              p4: { score: 24, st: 'ok', at: at(-12), note: '' }
            },
            att: att(12) }
        ],
        announcements: [
          { id: 'a1', title: 'สอบ ProofQuiz บทอนุกรม วันศุกร์นี้ คาบ 3', body: 'ทบทวนสูตรผลบวก n พจน์แรกของอนุกรมเลขคณิตและเรขาคณิตมาด้วยนะ\nเข้าสอบผ่านปุ่ม "ทำข้อสอบ" ในแอปนี้ได้เลย', link: '', pinned: true, at: day(-1) + ' 18:20', teacher: 'ครูนัฎฐกิตติ์ เพชรี', subject: 'คณิตศาสตร์เพิ่มเติม 3' },
          { id: 'a2', title: 'ส่งโครงงานเซ้งปวย ภายในวันพุธ 16:00', body: 'ส่งเป็นไฟล์ PDF กลุ่มละ 1 ไฟล์', link: 'https://aofnattakit.github.io/', pinned: false, at: day(0) + ' 07:45', teacher: 'ครูนัฎฐกิตติ์ เพชรี', subject: 'คณิตศาสตร์เพิ่มเติม 3' },
          { id: 'a3', title: 'งดเรียนฟิสิกส์วันจันทร์ (ประชุมครู)', body: '', link: '', pinned: false, at: day(-3) + ' 15:02', teacher: 'ครูตัวอย่าง วิทยา', subject: '' }
        ],
        exams: [
          { assignment: 'm3', examId: 'M5SEQAP-57-1113', title: 'การหาพจน์ของลำดับเลขคณิต · ม.5/7', status: 'scheduled', openAt: Date.now() - 38 * 864e5, closeAt: Date.now() - 38 * 864e5 + 36e5, retake: false, grade: '5', done: true },
          { assignment: 'm8', examId: 'M5SERAP-57-1221', title: 'อนุกรมเลขคณิต · ม.5/7', status: 'scheduled', openAt: Date.now() - 10 * 60e3, closeAt: Date.now() + 40 * 60e3, retake: false, grade: '5', done: false },
          { assignment: 'm9', examId: 'M5SERGP-57-1224', title: 'อนุกรมเรขาคณิต · ม.5/7', status: 'scheduled', openAt: Date.now() + 3 * 864e5, closeAt: Date.now() + 3 * 864e5 + 36e5, retake: false, grade: '5', done: false },
          { assignment: 'p5', examId: 'P5WORK-57-1215', title: 'งานและพลังงาน · ม.5/7', status: 'scheduled', openAt: Date.now() - 6 * 864e5, closeAt: Date.now() - 6 * 864e5 + 36e5, retake: false, grade: '5', done: false }
        ],
        pages: [
          { slug: 'kruaof', title: 'ห้องเรียน|ครูนัฎฐกิตติ์', teacher: 'ครูนัฎฐกิตติ์ เพชรี', links: [{ name: 'คลิปทบทวนลำดับ', sub: 'SnapLearn', emoji: '🎬', url: 'https://aofnattakit.github.io/', color: 'teal' }] }
        ]
      };
    }
  };
  /* บัตรสะสมแต้ม (เดโม: เก็บในหน่วยความจำ ไม่บันทึกจริง) — รูปแบบเดียวกับผลของ cr_pt_me */
  var CFG = { ontime: 10, early: 15, streakN: 5, streak: 30, qFull: 20, q80: 10, bonusCost: 100, bonusCap: 5, lateCost: 150, retakeCost: 200, gold: 300, plat: 700 };
  function ts(n, h) { return day(n) + ' ' + (h || '10:00'); }
  var LOG = [
    { id: 9, at: ts(-2, '13:20'), pts: 20, label: 'ครูให้แต้ม: ตอบคำถามในห้อง', st: 'ok', kind: 'award' },
    { id: 8, at: ts(-5, '09:00'), pts: -100, label: 'แลกคะแนนเสริม 1 คะแนน', st: 'ok', kind: 'redeem' },
    { id: null, at: ts(-14), pts: 10, label: 'ส่ง สอบกลางภาค ตรงเวลา', st: 'ok', kind: 'auto' },
    { id: null, at: ts(-20, '09:10'), pts: 10, label: 'ProofQuiz ProofQuiz ลำดับเลขคณิต ได้ตั้งแต่ 80%', st: 'ok', kind: 'auto' },
    { id: null, at: ts(-20, '09:10'), pts: 10, label: 'ส่ง ProofQuiz ลำดับเลขคณิต ตรงเวลา', st: 'ok', kind: 'auto' },
    { id: 5, at: ts(-21, '14:00'), pts: 50, label: 'ครูให้แต้ม: ช่วยเพื่อนทำโจทย์', st: 'ok', kind: 'award' },
    { id: null, at: ts(-25), pts: 30, label: 'ส่งตรงเวลาติดกันครบ 5 งาน', st: 'ok', kind: 'auto' },
    { id: null, at: ts(-31), pts: 15, label: 'ส่ง แบบฝึกหัด 1.1 ลำดับเลขคณิต ก่อนกำหนด', st: 'ok', kind: 'auto' },
    { id: 2, at: ts(-35, '11:00'), pts: 275, label: 'ครูให้แต้ม: แต้มสะสมจากภาคเรียนที่แล้ว', st: 'ok', kind: 'award' }
  ];
  var PT = { id: 'S-MATH', code: 'ค32201', name: 'คณิตศาสตร์เพิ่มเติม 3', on: true, cfg: CFG, bonus: 1, pendingBonus: 0, cp: [],
    lateList: [{ id: 'm2', title: 'แบบฝึกหัด 1.2 ลำดับเรขาคณิต' }], quizList: [{ id: 'm8', title: 'ProofQuiz อนุกรมเลขคณิต' }, { id: 'm9', title: 'ProofQuiz อนุกรมเรขาคณิต' }] };
  var NEXT = 100;
  function sums() {
    PT.earned = LOG.reduce(function (n, x) { return n + (x.pts > 0 && x.st === 'ok' ? x.pts : 0); }, 0);
    PT.spent = LOG.reduce(function (n, x) { return n + (x.kind === 'redeem' && x.st !== 'rejected' ? -x.pts : 0); }, 0);
    PT.bal = PT.earned - PT.spent; PT.log = LOG.slice();
  }
  window.SL_DEMO.pts = function () { sums(); return JSON.parse(JSON.stringify({ subjects: [PT] })); };
  window.SL_DEMO.ptCall = function (fn, a) {
    return new Promise(function (ok, no) { setTimeout(function () {
      sums();
      if (fn === 'cr_pt_cancel') { LOG = LOG.filter(function (x) { if (x.id === a.p_id && x.st === 'pending') { if (/คะแนนเสริม/.test(x.label)) PT.pendingBonus--; return false; } return true; }); return ok({ ok: true }); }
      var cost = CFG[a.p_reward + 'Cost'];
      if (PT.bal < cost) return no(new Error('แต้มไม่พอ (ต้องใช้ ' + cost + ' แต้ม)'));
      var t = { bonus: 'แลกคะแนนเสริม 1 คะแนน', late: 'แลกคูปองส่งช้าไม่หักคะแนน', retake: 'แลกคูปองสอบซ่อม ProofQuiz' }[a.p_reward];
      var it = [].concat(PT.lateList, PT.quizList).filter(function (x) { return x.id === a.p_assignment; })[0];
      if (a.p_reward === 'bonus') PT.pendingBonus++;
      if (a.p_reward === 'late') PT.lateList = PT.lateList.filter(function (x) { return x.id !== a.p_assignment; });
      var d = new Date(), p2 = function (x) { return String(x).padStart(2, '0'); };
      LOG.unshift({ id: NEXT++, at: day(0) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()), pts: -cost, label: t + (it && a.p_reward !== 'bonus' ? ' · ' + it.title : ''), st: 'pending', kind: 'redeem' });
      ok({ ok: true });
    }, 300); });
  };
  window.SL_DEMO_ON = false;
})();
