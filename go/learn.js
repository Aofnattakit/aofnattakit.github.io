/* BJ1 Smart Learn — แอปนักเรียน (aofnattakit.github.io/go/)
   ข้อมูล: cr_student_view (เลขประจำตัว + PIN) จากฐานข้อมูลกลางของ BJ1 Smart Score
   คะแนน/เกรด/ส่งช้า/จิตพิสัย คิดด้วย sc/grade-core.js ซึ่งคัดลอกสูตรจาก Smart Score ตรง ๆ (tools/build_grade_core.py)
   ?t=<slug> ยังเป็นหน้าทางลัดของครูแต่ละท่าน (แสดงเมื่อยังไม่เข้าระบบ) */
(function () {
  'use strict';
  var SB = 'https://owwrfnqrvjxpaidphwcp.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_H0qDyh4MvQf264xqQj6Mvw_szNdH2vv';
  var LS_ME = 'bj1learn.me', LS_VIEW = 'bj1learn.view', LS_SEEN = 'bj1learn.seen', LS_SUBJ = 'bj1learn.subj';
  var DEMO = !!window.SL_DEMO;
  var COLOR = { pre: '#2b86ea', mid: '#f3771d', post: '#8047ba', final: '#e0457b', att: '#12a58f' };
  var PARTS = ['pre', 'mid', 'post', 'final', 'att'];
  var T = (new URLSearchParams(location.search).get('t') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');

  var ME = null, VIEW = null, B = null, AT = 0, ERR = '', LOADING = false, TAB = 'home', SUBJ = '';

  /* ---------- ตัวช่วย ---------- */
  function $(id) { return document.getElementById(id); }
  function atTH(at) { var d = new Date(String(at).replace(' ', 'T')); if (isNaN(d)) return String(at);
    try { return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }) + ' ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }) + ' น.'; } catch (e) { return String(at); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function firstName(n) { return String(n || '').replace(/^(เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นางสาว|นาย|น\.ส\.)\s*/, '').split(/\s+/)[0]; }
  function dueLabel(d) { if (!d) return '—'; try { return new Date(d + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); } catch (e) { return d; } }
  function hhmm(t) { var d = new Date(t), td = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return (d.toDateString() === td.toDateString() ? '' : d.getDate() + '/' + (d.getMonth() + 1) + ' ') + p(d.getHours()) + ':' + p(d.getMinutes()) + ' น.'; }
  function safeUrl(u) { u = String(u || '').trim(); return /^https?:\/\/[^\s<>"]+$/i.test(u) ? u : ''; }
  var toastT; function toast(m) { var t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2400); }
  function svg(p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
    score: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    bell: svg('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    me: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    sync: svg('<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8"/><path d="M21 4v5h-5M3 20v-5h5"/>')
  };

  /* ---------- เรียกฐานข้อมูล ---------- */
  function rpc(fn, body) {
    return fetch(SB + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && (j.message || j.hint)) || 'HTTP ' + r.status); return j; }); });
  }
  function getView(code, pin) {
    if (DEMO) return new Promise(function (ok, no) { setTimeout(function () { (code === window.SL_DEMO.code && pin === window.SL_DEMO.pin) ? ok(window.SL_DEMO.view()) : ok({ error: 'PIN ไม่ถูกต้อง' }); }, 350); });
    return rpc('cr_student_view', { p_code: code, p_pin: pin });
  }
  function setView(v, at) {
    VIEW = v; AT = at || Date.now();
    try { B = SLGrade.build(v); } catch (e) { B = null; ERR = 'แสดงคะแนนไม่ได้ กรุณาแจ้งครู'; console.error(e); }
    if (B && !B.subjects.some(function (s) { return s.id === SUBJ; })) SUBJ = B.subjects[0] ? B.subjects[0].id : '';
  }
  function refresh(silent) {
    if (!ME || LOADING) return; LOADING = true; ERR = ''; paintSync();
    getView(ME.code, ME.pin).then(function (v) {
      if (v && v.error) {
        if (/ไม่พบเลขประจำตัว|PIN ไม่ถูกต้อง/.test(v.error)) { logout(); toast('กรุณาเข้าสู่ระบบใหม่: ' + v.error); return; }
        throw new Error(v.error);
      }
      setView(v); saveView();
      if (!silent) toast('อัปเดตข้อมูลล่าสุดแล้ว');
    }).catch(function (e) {
      ERR = navigator.onLine === false ? 'ไม่มีอินเทอร์เน็ต แสดงข้อมูลที่จำไว้' : 'โหลดข้อมูลใหม่ไม่ได้ แสดงข้อมูลที่จำไว้';
      if (!silent) toast(ERR);
    }).then(function () { LOADING = false; render(); });
  }

  /* ---------- ส่วนแสดงผลที่ใช้ซ้ำ ---------- */
  function ring(total, wsum, cls, r) {
    r = r || 56; var c = 2 * Math.PI * r, p = wsum ? Math.max(0, Math.min(1, total / wsum)) : 0, s = (r + 14) * 2;
    return '<svg class="' + cls + '" viewBox="0 0 ' + s + ' ' + s + '" role="img" aria-label="คะแนน ' + total + ' จาก ' + wsum + '">' +
      '<circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="var(--ring)" stroke-width="14"/>' +
      '<circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="var(--good)" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + s / 2 + ' ' + s / 2 + ')"/>' +
      (cls === 'ring' ? '<text x="50%" y="50%" text-anchor="middle" class="n">' + total + '</text><text x="50%" y="66%" text-anchor="middle" class="s">จาก ' + wsum + '</text>'
        : '<text x="50%" y="50%" dy=".35em" text-anchor="middle">' + total + '</text>') + '</svg>';
  }
  /* ป้ายสถานะ: ข้อความเดียวกับ stChip ใน Smart Score */
  function stTag(it, set) {
    var r = it.r, a = it.a;
    if (!r) return '<span class="st no">ยังไม่ส่ง</span>';
    if (r.st === 'late') { var L = set.late || {};
      var t = a.latePolicy === 'none' || L.mode === 'none' ? '' : L.mode === 'fixed' ? ' −' + L.fixed : it.latePct ? ' −' + it.latePct + '%' : '';
      return '<span class="st late">ส่งช้า' + esc(t) + '</span>'; }
    return '<span class="st ' + esc(r.st) + '">' + esc(SLGrade.ST_LABEL[r.st] || r.st) + '</span>';
  }
  /* นับถอยหลัง: เงื่อนไขเดียวกับ dCountdown ใน Smart Score */
  function countdown(it) {
    if (it.r && it.r.st === 'missing') return '<span class="cd bad">ขาดส่ง</span>';
    var d = it.days;
    if (d == null) return '<span class="cd">ไม่มีกำหนดส่ง</span>';
    if (it.past) return '<span class="cd bad">เลยกำหนด ' + Math.max(1, -d) + ' วัน</span>';
    if (d === 0) return '<span class="cd warn">ส่งภายในวันนี้ ' + esc(it.a.dueTime || '') + '</span>';
    if (d <= 3) return '<span class="cd warn">อีก ' + d + ' วัน</span>';
    return '<span class="cd">อีก ' + d + ' วัน · ' + dueLabel(it.a.due) + '</span>';
  }
  /* งานค้าง: เงื่อนไขเดียวกับ renderDash (ยังไม่ส่ง/ขาดส่ง ไม่นับที่ยกเว้น) เรียงงานเลยกำหนดก่อน แล้วตามวันส่ง */
  function todos() {
    var out = [];
    B.subjects.forEach(function (s) { s.items.forEach(function (it) { if (!it.done && !(it.r && it.r.st === 'excused')) out.push({ it: it, s: s }); }); });
    return out.sort(function (x, y) { return (y.it.past - x.it.past) || ((x.it.a.due || '9999') + (x.it.a.dueTime || '')).localeCompare((y.it.a.due || '9999') + (y.it.a.dueTime || '')); });
  }
  /* แสดงเกรดเมื่อสอบปลายภาคแล้ว (หรือครูเก็บครบทุกส่วน) · ก่อนหน้านั้นแสดง % ของคะแนนที่ครูเก็บแล้ว (ครูเลือกข้อ ข. 21 ธ.ค. 69) */
  function gradeReady(s) { return s.items.some(function (it) { return it.a.type === 'final' && it.r && (it.r.score != null || it.r.st === 'missing'); }) || (s.g.wsum > 0 && s.g.sofar >= s.g.wsum); }
  function soFarPct(g) { return g.sofar ? Math.round(g.total / g.sofar * 100) : null; }
  /* ข้อสอบ: ชิ้นงานที่ผูกกับ ProofQuiz หรือสอบกลางภาค/ปลายภาค · สถานะคิดจากเวลาของรอบสอบ (เงื่อนไขเดียวกับ state() ใน ProofQuiz) */
  function examOf(it) {
    var rs = ((VIEW && VIEW.exams) || []).filter(function (e) { return e.assignment === it.a.id; });
    if (!rs.length && it.a.type !== 'mid' && it.a.type !== 'final') return null;
    if (it.done || (it.r && it.r.st === 'excused')) return { st: 'done' };
    if (it.r && it.r.st === 'missing') return { st: 'missed' };
    var now = Date.now(), open = null, up = null;
    rs.forEach(function (e) {
      var st = e.status === 'open' ? 'open' : e.status === 'closed' ? 'closed' : now < e.openAt ? 'upcoming' : (e.closeAt && now >= e.closeAt ? 'ended' : 'open');
      if (st === 'open' && !e.done) open = open || e; else if (st === 'upcoming' && (!up || e.openAt < up.openAt)) up = e;
    });
    if (open) return { st: 'open', e: open };
    if (up) return { st: 'upcoming', e: up };
    return { st: rs.length ? 'missed' : 'wait' };
  }
  function examUrl(e) { return '../exam/#m' + encodeURIComponent(e.grade || '') + '-x' + encodeURIComponent(e.examId); }
  function whenTh(ms) { var d = new Date(+ms); return d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' น.'; }
  function examTag(it, x) {
    if (x.st === 'open') return '<a class="cd go" href="' + esc(examUrl(x.e)) + '">ไปสอบเลย ›</a>';
    if (x.st === 'upcoming') return '<span class="cd">เปิดสอบ ' + esc(whenTh(x.e.openAt)) + '</span>';
    if (x.st === 'missed') return '<span class="cd bad">' + (it.r && it.r.st === 'missing' ? 'ขาดสอบ' : 'พลาดสอบ') + ' · ติดต่อครู</span>';
    return '<span class="cd">รอสอบ' + (it.a.due ? ' · ' + dueLabel(it.a.due) : '') + '</span>';
  }
  var EX_ORDER = { open: 0, upcoming: 1, missed: 2, wait: 3 };
  function splitTodos() {
    var work = [], exam = [];
    todos().forEach(function (x) { var e = examOf(x.it); if (e && e.st !== 'done') { x.ex = e; exam.push(x); } else if (!e) work.push(x); });
    /* รอบสอบที่ไม่ได้ผูกชิ้นงาน (ไม่ลงคะแนน): แสดงด้วย จะได้ไม่พลาดสอบ */
    ((VIEW && VIEW.exams) || []).forEach(function (e) {
      if (e.assignment || e.done) return;
      var now = Date.now(), st = e.status === 'open' ? 'open' : e.status === 'closed' ? '' : now < e.openAt ? 'upcoming' : (e.closeAt && now >= e.closeAt ? 'missed' : 'open');
      if (st) exam.push({ it: { a: { id: e.examId, title: e.title, type: '', max: null }, r: null }, s: { name: 'ProofQuiz' }, ex: { st: st, e: e } });
    });
    exam.sort(function (a, b) { return (EX_ORDER[a.ex.st] - EX_ORDER[b.ex.st]) || ((a.ex.e ? a.ex.e.openAt : 0) - (b.ex.e ? b.ex.e.openAt : 0)); });
    return { work: work, exam: exam };
  }
  var FILTER = 'all';
  function anns() { return (VIEW && VIEW.announcements) || []; }
  function unread() { var seen = ls(LS_SEEN) || ''; return anns().filter(function (a) { return String(a.at) > seen; }).length; }

  /* มาจาก ProofQuiz (?next=m3): เข้าเสร็จแล้วพากลับไปหน้าข้อสอบ · รับเฉพาะ exam หรือ m ตามด้วยตัวเลข */
  var NEXT = (/[?&]next=(exam|m\d{1,2})(?:&|$)/.exec(location.search) || [])[1] || '';
  function goNext() {
    if (!NEXT || DEMO) return false;
    if (!(ssOwn() || ls(LS_ME))) { NEXT = ''; toast('เบราว์เซอร์นี้ไม่ยอมให้จำการเข้าสู่ระบบ ลองเปิดด้วย Chrome หรือ Safari'); return false; }
    location.replace('../exam/' + (NEXT === 'exam' ? '' : '#' + NEXT)); return true;
  }
  /* ---------- หน้าเข้าสู่ระบบ (+ ปุ่มทางลัดเดิม) ---------- */
  function renderLogin(page) {
    var title = 'ห้องเรียน <span>ครูนัฎฐกิตติ์</span>';
    if (page) { var tt = String(page.title || '').split('|'); title = esc(tt[0].trim() || 'ห้องเรียน') + ' <span>' + esc(tt.slice(1).join(' ').trim() || page.name || '') + '</span>'; }
    var links = page ? (page.links || []) : ((window.LINKS && LINKS.student) || []).filter(function (l) { return !/smartscore\/\?mode=student/.test(l.url); });
    $('app').innerHTML = '<div class="login">' + (DEMO ? '<div class="demo">เดโม · ข้อมูลตัวอย่าง ใช้เลขประจำตัว <b>' + esc(window.SL_DEMO.code) + '</b> PIN <b>' + esc(window.SL_DEMO.pin) + '</b></div>' : '') +
      '<div class="brand"><div class="logo"><i></i><i></i><i></i><i></i></div><div><h1>BJ1 Smart <span>Learn</span></h1><div class="sub">คะแนน · งานค้าง · การเข้าเรียน · ประกาศ ในแอปเดียว</div></div></div>' + (NEXT ? '<div class="nx">📝 เข้าสู่ระบบก่อน แล้วจะพาไปหน้าข้อสอบ</div>' : '') +
      '<form class="card" id="lf" autocomplete="on"><div class="fld"><label for="lc">เลขประจำตัวนักเรียน</label><input id="lc" name="username" inputmode="numeric" autocomplete="username" maxlength="12" required></div>' +
      '<div class="fld"><label for="lp">PIN 4 หลัก</label><input id="lp" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" required></div>' +
      '<label class="own"><input type="checkbox" id="lo1"> <span>เครื่องนี้ใช้หลายคน <small>ปิดแล้วไม่จำ</small></span></label><button class="btn" id="lb">เข้าสู่ระบบ</button><p class="err" id="le" role="alert"></p>' +
      '<p class="note">PIN อยู่บนบัตร QR ที่ครูแจก · ลืม PIN ให้แจ้งครูประจำวิชา<br>เข้าครั้งเดียว ใช้ได้ทั้ง Smart Learn และ ProofQuiz</p></form>' +
      (links.length ? '<div class="sec">' + title + '</div><div class="links">' + links.map(linkTile).join('') + '</div>' : '') + '<div data-bj1-about="smartlearn" style="margin:18px 0 8px"></div></div>';
    $('nav').hidden = true;
    try { var why = sessionStorage.getItem('bj1-why'); if (why) { $('le').textContent = why; sessionStorage.removeItem('bj1-why'); } } catch (e) {}
    $('lf').onsubmit = function (e) {
      e.preventDefault(); var c = $('lc').value.trim(), p = $('lp').value.trim(), er = $('le'), b = $('lb');
      if (!c) { er.textContent = 'กรอกเลขประจำตัวก่อน'; return; } if (!p) { er.textContent = 'กรอก PIN ด้วย'; return; }
      b.disabled = true; b.textContent = 'กำลังตรวจสอบ…'; er.textContent = '';
      getView(c, p).then(function (v) {
        if (v && v.error) { er.textContent = v.error; return; }
        ME = { code: c, pin: p }; keepMe($('lo1') && $('lo1').checked); setView(v); saveView(); if (goNext()) return; TAB = 'home'; render(); window.scrollTo(0, 0);
        toast('สวัสดี ' + firstName(B && B.student.name));
      }).catch(function () { er.textContent = navigator.onLine === false ? 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ ลองอีกครั้ง' : 'ระบบยุ่งอยู่ ลองอีกครั้งในอีกสักครู่'; })
        .then(function () { b.disabled = false; b.textContent = 'เข้าสู่ระบบ'; });
    };
  }
  function linkTile(l, i) {
    var u = safeUrl(l.url), soon = l.soon || !u;
    var inApp = !!u && new URL(u, location.href).origin === location.origin; /* ระบบของครูเอง: เปิดในแอปเดิม จะได้ไม่ต้องเข้าระบบซ้ำ */
    return '<a class="lk' + (soon ? ' soon' : '') + '" ' + (u ? 'href="' + esc(u) + '"' : '') + (inApp ? '' : ' target="_blank" rel="noopener"') + '><span class="e">' + esc(l.emoji || '🔗') + '</span><span><b>' + esc(l.name) + '</b><small>' + esc(soon && l.soon ? 'เร็ว ๆ นี้' : (l.sub || '')) + '</small></span></a>';
  }

  /* ---------- แอป ---------- */
  function render() {
    if (!ME) return T ? loadPage() : renderLogin(null);
    $('nav').hidden = false;
    if (!B) { $('app').innerHTML = '<div class="card empty"><b>' + (ERR || 'กำลังโหลดข้อมูล…') + '</b></div>'; paintNav(); return; }
    var s = B.student, n = unread();
    var head = '<div class="top"><div class="who"><span class="hi">' + esc(s.cls) + (s.no ? ' · เลขที่ ' + esc(s.no) : '') + '</span><h1>สวัสดี <span>' + esc(firstName(s.name)) + '</span></h1></div>' +
      '<button class="ib" id="sync" aria-label="อัปเดตข้อมูล">' + IC.sync + '</button>' +
      '<button class="ib" id="bell" aria-label="ประกาศ ' + n + ' รายการใหม่">' + IC.bell + (n ? '<span class="bd">' + n + '</span>' : '') + '</button></div>' +
      (DEMO ? '<div class="demo">เดโม · ข้อมูลตัวอย่าง ไม่ใช่คะแนนจริง</div>' : '') +
      ((ERR || Date.now() - AT > 5 * 60e3) ? '<div class="stamp' + (ERR ? ' off' : '') + '">ข้อมูลเมื่อ ' + hhmm(AT) + (ERR ? ' · ' + esc(ERR) : '') + '</div>' : '');
    var body = TAB === 'score' ? pScore() : TAB === 'news' ? pNews() : TAB === 'me' ? pMe() : pHome();
    $('app').innerHTML = head + body;
    $('sync').onclick = function () { refresh(false); };
    $('bell').onclick = function () { go('news'); };
    bind(); paintNav(); paintSync();
    if (TAB === 'news' && anns().length) ls(LS_SEEN, anns().reduce(function (m, a) { return String(a.at) > m ? String(a.at) : m; }, ls(LS_SEEN) || ''));
  }
  function paintSync() { var b = $('sync'); if (b) b.classList.toggle('spin', LOADING); }
  function paintNav() {
    var n = ME && VIEW ? unread() : 0;
    var ex = ME && VIEW && B ? splitTodos().exam.filter(function (x) { return x.ex.st === 'open'; }).length : 0;
    $('nav').innerHTML = '<div class="in">' + [['home', 'หน้าแรก', IC.home], ['score', 'คะแนน', IC.score], ['news', 'ประกาศ', IC.bell], ['me', 'ฉัน', IC.me]].map(function (x) {
      return '<button data-tab="' + x[0] + '" class="' + (TAB === x[0] ? 'on' : '') + '"' + (TAB === x[0] ? ' aria-current="page"' : '') + '>' + x[2] + x[1] + (x[0] === 'news' && n && TAB !== 'news' ? '<span class="bd">' + n + '</span>' : '') + (x[0] === 'home' && ex ? '<span class="bd" aria-label="ข้อสอบที่ยังไม่ได้สอบ ' + ex + ' รอบ">' + ex + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    $('nav').querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { go(b.dataset.tab); }; });
  }
  function go(t, subj) { TAB = t; if (subj) { SUBJ = subj; ls(LS_SUBJ, subj); } render(); window.scrollTo(0, 0); }
  function bind() {
    document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go, b.dataset.s); }; });
    document.querySelectorAll('[data-subj]').forEach(function (b) { b.onclick = function () { SUBJ = b.dataset.subj; ls(LS_SUBJ, SUBJ); render(); }; });
    var q = $('qrb'); if (q) q.onclick = showQR;
    document.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { FILTER = b.dataset.f; render(); }; });
    document.querySelectorAll('[data-jump]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var t = $(a.dataset.jump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
    var o = $('out'); if (o) o.onclick = function () { logout(); toast('ออกจากระบบแล้ว'); };
    var th = $('theme'); if (th) th.onclick = function () { var d = document.documentElement, n = d.dataset.theme === 'dark' ? 'light' : 'dark'; d.dataset.theme = n; try { localStorage.setItem('kruaof.theme', n); } catch (e) {} render(); };
  }

  /* หน้าแรก */
  function pHome() {
    if (!B.subjects.length) return '<div class="card empty"><b>ยังไม่มีรายวิชา</b>ครูยังไม่ได้เพิ่มห้องของเธอในรายวิชาใด</div>' + quick();
    var sp = splitTodos(), W = sp.work, E = sp.exam, late = W.filter(function (x) { return x.it.past || (x.it.r && x.it.r.st === 'missing'); }).length, openE = E.filter(function (x) { return x.ex.st === 'open'; }).length;
    var hero = '<section class="hero">' + (W.length || E.length
        ? '<div class="stats"><a class="stat" href="#sec-work" data-jump="sec-work"><span class="k">ยังไม่ส่งงาน</span><span class="big">' + W.length + ' <span>ชิ้น</span></span></a>' +
          '<a class="stat" href="#sec-exam" data-jump="sec-exam"><span class="k">ยังไม่ได้สอบ</span><span class="big">' + E.length + ' <span>ครั้ง</span></span></a></div>' +
          '<p>' + (openE ? 'มีข้อสอบเปิดอยู่ตอนนี้ ' + openE + ' รอบ ไปสอบได้เลย' : late ? 'มีงานเลยกำหนด ' + late + ' ชิ้น รีบส่งนะ' : W.length ? 'ส่งให้ทันกำหนดนะ' : 'งานส่งครบแล้ว เหลือสอบอีก ' + E.length + ' ครั้ง') + '</p>'
        : '<div class="k">งานที่ต้องทำ</div><div class="big">ส่งครบ <span>แล้ว</span></div><p>ส่งงานและสอบครบทุกชิ้น เก่งมาก 🎉</p>') +
      '<div class="row"><button class="pill g" id="qrb">▦ QR ของฉัน</button>' + examPill() + '</div></section>';
    function rows(L, tag) { return L.slice(0, 8).map(function (x) {
      return '<div class="todo"><i class="dot" style="background:' + (COLOR[x.it.a.type] || '#7c5cff') + '"></i><div class="t"><b>' + esc(x.it.a.title) + '</b><span class="sub">' + esc(x.s.name) + (x.it.a.max == null ? '' : ' · เต็ม ' + esc(x.it.a.max)) + '</span></div>' + tag(x) + '</div>';
    }).join('') + (L.length > 8 ? '<p class="sub" style="margin:8px 0 0">และอีก ' + (L.length - 8) + ' รายการ ดูได้ในแท็บคะแนน</p>' : ''); }
    var list = (E.length ? '<section class="card" id="sec-exam"><h2>ยังไม่ได้สอบ <small>' + E.length + ' ครั้ง</small></h2>' + rows(E, function (x) { return examTag(x.it, x.ex); }) + '</section>' : '') +
      (W.length ? '<section class="card" id="sec-work"><h2>ยังไม่ส่งงาน <small>' + W.length + ' ชิ้น</small></h2>' + rows(W, function (x) { return countdown(x.it); }) + '</section>' : '');
    var subs = '<section><div class="sec" style="margin-top:4px">รายวิชาของฉัน</div><div class="subs">' + B.subjects.map(function (s) {
      var g = s.g, at = s.att;
      return '<button class="sj" data-go="score" data-s="' + esc(s.id) + '">' + ring(g.total, g.wsum, 'mring', 20) + '<span class="t"><b>' + esc(s.label) + '</b><span class="sub">' + esc(s.teacher || '') +
        (at.n ? ' · เข้าเรียน ' + Math.round(at.pct == null ? 100 : at.pct) + '%' : '') + '</span><span class="bar"><i style="width:' + (g.wsum ? Math.min(100, g.total / g.wsum * 100) : 0) + '%"></i></span></span>' +
        (gradeReady(s) ? '<span class="gr">' + esc(g.grade) + '<small>เกรด</small></span>' : '<span class="gr">' + (soFarPct(g) == null ? '—' : soFarPct(g) + '<span style="font-size:13px">%</span>') + '<small>ที่เก็บแล้ว</small></span>') + '</button>';
    }).join('') + '</div></section>';
    var a = anns()[0];
    var news = a ? '<section class="card" style="margin-top:14px"><h2>ประกาศล่าสุด <button class="pill o" data-go="news">ดูทั้งหมด</button></h2>' + annHtml(a) + '</section>' : '';
    return hero + list + subs + news;
  }
  function examPill() { return '<a class="pill w" href="../exam/' + (B && B.student && (/(\d+)/.exec(B.student.cls) || [])[1] ? '#m' + /(\d+)/.exec(B.student.cls)[1] : '') + '">📝 ทำข้อสอบ</a>'; }
  function quick() { return '<div class="row"><button class="pill o" id="qrb">▦ QR ของฉัน</button></div>'; }

  /* หน้าคะแนนรายวิชา */
  function pScore() {
    if (!B.subjects.length) return '<div class="card empty"><b>ยังไม่มีรายวิชา</b></div>';
    var s = B.subjects.filter(function (x) { return x.id === SUBJ; })[0] || B.subjects[0], g = s.g, set = s.settings, b = g.beh;
    var chips = B.subjects.length > 1 ? '<div class="chips" role="tablist">' + B.subjects.map(function (x) { return '<button class="chip' + (x.id === s.id ? ' on' : '') + '" role="tab" aria-selected="' + (x.id === s.id) + '" data-subj="' + esc(x.id) + '">' + esc(x.name) + '</button>'; }).join('') + '</div>' : '';
    var goal = s.next ? 'อีก <b>' + s.next.need + '</b> คะแนน จะได้เกรด <b>' + esc(s.next.g) + '</b>' : 'เกรดสูงสุดแล้ว รักษาไว้นะ 🏆';
    var ready = gradeReady(s), sp = soFarPct(g);
    var sum = '<section class="card"><div class="sub" style="margin-bottom:8px">' + esc(s.label) + (s.teacher ? ' · ' + esc(s.teacher) : '') + (s.term ? ' · ภาค ' + esc(s.term) : '') + '</div>' +
      '<div class="sumrow">' + ring(g.total, g.wsum, 'ring') + '<div>' + (ready
        ? '<div class="sub">เกรด</div><div class="gbig"><b class="' + (g.grade === '0' ? 'zero' : '') + '">' + esc(g.grade) + '</b><span class="sub">' + (g.wsum ? Math.round(g.pct) : 0) + '%</span></div><div class="goal">' + goal + '</div>'
        : '<div class="sub">ทำได้จากคะแนนที่ครูเก็บแล้ว</div><div class="gbig"><b>' + (sp == null ? '—' : sp + '%') + '</b></div>' +
          '<div class="goal">ครูเก็บไปแล้ว <b>' + g.sofar + '</b> จาก ' + g.wsum + ' คะแนน · ทำได้ <b>' + g.total + '</b><br><span class="sub">เกรดจะขึ้นหลังสอบปลายภาค</span></div>') +
      '</div></div></section>';
    var parts = '<section class="card"><h2>คะแนนแต่ละส่วน <small>รวม ' + g.total + '/' + g.wsum + '</small></h2>' + PARTS.map(function (t) {
      var p = g.parts[t]; if (!p.w) return '';
      return '<div class="part"><div class="h"><i class="dot" style="background:' + COLOR[t] + '"></i><b>' + esc(SLGrade.TYPE_NAME[t]) + '</b><span class="v"><b>' + p.pts + '</b> / ' + p.w + '</span></div><div class="bar"><i style="width:' + (p.w ? p.pts / p.w * 100 : 0) + '%;background:' + COLOR[t] + '"></i></div></div>';
    }).join('') + '</section>';
    var pend = function (it) { return !it.done && !(it.r && it.r.st === 'excused'); };
    var nW = s.items.filter(function (it) { return pend(it) && !examOf(it); }).length, nE = s.items.filter(function (it) { var x = examOf(it); return x && x.st !== 'done'; }).length;
    var keep = function (it) { if (FILTER === 'work') return pend(it) && !examOf(it); if (FILTER === 'exam') { var x = examOf(it); return !!x && x.st !== 'done'; } return true; };
    var items = s.items.filter(keep), fbar = '<div class="chips fl" role="group" aria-label="กรองชิ้นงาน">' + [['all', 'ทั้งหมด'], ['work', 'ค้างส่ง · ' + nW], ['exam', 'ยังไม่ได้สอบ · ' + nE]].map(function (f) {
      return '<button class="chip sm' + (FILTER === f[0] ? ' on' : '') + '" data-f="' + f[0] + '" aria-pressed="' + (FILTER === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>';
    var chart = '<section class="card"><h2>คะแนนรายชิ้นงาน <small>' + s.items.length + ' ชิ้น</small></h2>' + fbar + (items.length ? SLGrade.TYPES.map(function (t) {
      var L = items.filter(function (it) { return it.a.type === t; }); if (!L.length) return ''; var p = g.parts[t];
      return '<div class="grp"><i class="dot" style="background:' + COLOR[t] + '"></i>' + esc(SLGrade.TYPE_NAME[t]) + '<span class="sub">' + p.pts + ' / ' + p.w + ' คะแนน</span></div>' + L.map(function (it) {
        var a = it.a, pct = it.got != null && a.max ? Math.min(100, it.got / a.max * 100) : 0;
        var ex = examOf(it), tag = ex && it.r && it.r.st === 'missing' ? '<span class="st missing">ขาดสอบ</span>' : ex && ex.st !== 'done' && !it.r ? '<span class="st no">ยังไม่ได้สอบ</span>' + (ex.st === 'open' ? ' <a class="st go" href="' + esc(examUrl(ex.e)) + '">ไปสอบ ›</a>' : '') : stTag(it, set);
        return '<div class="hb"><span class="name">' + esc(a.title) + '<small>' + (a.due ? (ex ? 'สอบ ' : 'ส่ง ') + dueLabel(a.due) + ' · ' : '') + tag + (it.r && it.r.at && it.r.st !== 'missing' && it.r.st !== 'excused' ? ' <span class="sent">✓ ' + (ex ? 'สอบเมื่อ ' : 'ส่งเมื่อ ') + esc(atTH(it.r.at)) + '</span>' : '') + '</small></span>' +
          '<span class="sc">' + (it.got != null ? it.got : '—') + '<small>/' + esc(a.max) + '</small>' + (it.pen ? '<span class="pen">หักส่งช้า (เดิม ' + esc(it.raw) + ')</span>' : '') + '</span>' +
          '<span class="trk"><i style="width:' + pct + '%;background:' + COLOR[t] + '"></i></span></div>';
      }).join('');
    }).join('') : '<div class="empty">' + (FILTER === 'all' ? 'ยังไม่มีชิ้นงาน' : 'ไม่มีรายการค้าง เยี่ยมมาก 🎉') + '</div>') + '</section>';
    var tip = b.miss ? 'ส่งงานที่ค้างให้ครบ จิตพิสัยจะกลับมาเพิ่มขึ้น' : b.late ? 'ส่งให้ตรงเวลา จะได้จิตพิสัยเต็มทุกชิ้น' : b.n ? 'ส่งตรงเวลาทุกชิ้น ยอดเยี่ยม!' : 'ยังไม่มีงานถึงกำหนด จิตพิสัยเริ่มต้นเต็ม';
    var beh = g.parts.att.w ? '<section class="card"><h2>การส่งงาน <small>จิตพิสัย ' + g.parts.att.pts + '/' + g.parts.att.w + '</small></h2><div class="beh">' + donut(b, g.parts.att.pts, g.parts.att.w) +
      '<ul><li><i style="background:#14a38b"></i>ตรงเวลา<b>' + b.ok + '</b></li><li><i style="background:#f0a33a"></i>ส่งช้า<b>' + b.late + '</b></li><li><i style="background:#e04b4b"></i>ขาดส่ง<b>' + b.miss + '</b></li><li><i style="background:#c9dced"></i>ยังไม่ถึงกำหนด<b>' + b.pend + '</b></li></ul></div>' +
      '<p class="sub" style="margin:8px 0 0">💡 ' + tip + '</p></section>' : '';
    var at = s.att, att = at.n ? '<section class="card"><h2>การเข้าเรียน <small>' + at.n + ' คาบ</small></h2><div class="attn"><span class="p">' + Math.round(at.pct == null ? 100 : at.pct) + '%</span><div class="adots">' +
      s.sessions.slice(-40).map(function (x) { var m = s.marks[x.key]; return m ? '<i class="m-' + esc(m) + '" title="' + esc(x.date) + ' คาบ ' + esc(x.period) + '"></i>' : ''; }).join('') + '</div></div>' +
      '<p class="sub" style="margin:8px 0 0">มา ' + at.p + ' · สาย ' + at.l + ' · ขาด ' + at.a + ' · ลา ' + at.e + '</p></section>' : '';
    return chips + sum + parts + chart + beh + att;
  }
  function donut(b, pts, w) {
    var seg = [[b.ok, '#14a38b'], [b.late, '#f0a33a'], [b.miss, '#e04b4b'], [b.pend, '#c9dced']], tot = seg.reduce(function (n, x) { return n + x[0]; }, 0), r = 46, c = 2 * Math.PI * r, off = 0;
    var arcs = tot ? seg.filter(function (x) { return x[0]; }).map(function (x) { var len = x[0] / tot * c, s = '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + x[1] + '" stroke-width="16" stroke-dasharray="' + Math.max(0, len - 2).toFixed(1) + ' ' + c.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 60 60)"/>'; off += len; return s; }).join('')
      : '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="var(--ring)" stroke-width="16"/>';
    return '<svg viewBox="0 0 120 120" role="img" aria-label="จิตพิสัย ' + pts + ' จาก ' + w + '">' + arcs + '<text x="60" y="64" text-anchor="middle">' + pts + '</text><text x="60" y="82" text-anchor="middle" class="s">จาก ' + w + '</text></svg>';
  }

  /* ประกาศ */
  function annHtml(a, isNew) {
    var u = safeUrl(a.link);
    return '<div class="ann"><b>' + esc(a.title) + '</b>' + (a.body ? '<p>' + esc(a.body) + '</p>' : '') + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">เปิดลิงก์ ›</a>' : '') +
      '<div class="m">' + (a.pinned ? '<span class="pin">ปักหมุด</span>' : '') + (isNew ? '<span class="new">ใหม่</span>' : '') + '<span>' + esc(a.teacher) + (a.subject ? ' · ' + esc(a.subject) : '') + ' · ' + esc(dateTh(a.at)) + '</span></div></div>';
  }
  function dateTh(s) { var d = new Date(String(s).replace(' ', 'T')); if (isNaN(d)) return s; return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + ' ' + String(s).slice(11, 16) + ' น.'; }
  function pNews() {
    var L = anns(), seen = ls(LS_SEEN) || '';
    return '<section class="card"><h2>ประกาศจากครู <small>' + L.length + ' รายการ</small></h2>' + (L.length ? L.map(function (a) { return annHtml(a, String(a.at) > seen); }).join('') : '<div class="empty"><b>ยังไม่มีประกาศ</b>เมื่อครูประกาศงานหรือข่าว จะขึ้นที่นี่</div>') + '</section>';
  }

  /* ฉัน */
  function pMe() {
    var s = B.student, pages = (VIEW && VIEW.pages) || [], base = ((window.LINKS && LINKS.student) || []).filter(function (l) { return !/smartscore\/\?mode=student/.test(l.url); });
    var exam = base.filter(function (l) { return /\/exam\//.test(l.url); }), rest = base.filter(function (l) { return !/\/exam\//.test(l.url); });
    var tl = [];
    pages.forEach(function (p) { (p.links || []).forEach(function (l) { if (!tl.some(function (x) { return x.url === l.url; }) && !base.some(function (x) { return x.url === l.url; })) tl.push({ name: l.name, sub: l.sub || p.teacher, emoji: l.emoji, url: l.url }); }); });
    return '<section class="card"><h2>' + esc(s.name) + '</h2><div class="sub">' + esc(s.cls) + (s.no ? ' · เลขที่ ' + esc(s.no) : '') + ' · <span class="mono">' + esc(s.id) + '</span></div>' +
      '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="pill g" id="qrb">▦ แสดง QR ของฉัน</button><button class="pill o" id="theme">' + (document.documentElement.dataset.theme === 'dark' ? '☀️ โหมดสว่าง' : '🌙 โหมดมืด') + '</button></div>' +
      '<p class="sub" style="margin:8px 0 0">ลืมบัตร? เปิด QR นี้ให้ครูสแกนส่งงานแทนได้</p></section>' +
      '<div class="sec">ทำข้อสอบและเรียนเพิ่ม</div><div class="links">' + exam.map(function (l) { return linkTile(Object.assign({}, l, { sub: 'สอบหลังเรียน · กดเพื่อเข้าสอบ' })).replace('class="lk', 'class="lk big'); }).join('') + rest.map(linkTile).join('') + '</div>' +
      (tl.length ? '<div class="sec">ลิงก์จากครู</div><div class="links">' + tl.map(linkTile).join('') + '</div>' : '') +
      '<section class="card" style="margin-top:18px"><button class="btn" id="out" style="background:var(--bad)">ออกจากระบบ</button><div data-bj1-about="smartlearn" style="margin-top:12px"></div><p class="note" style="margin-bottom:0">ใช้เครื่องเพื่อนหรือเครื่องของโรงเรียน กดออกจากระบบทุกครั้ง คะแนนเป็นข้อมูลส่วนตัว</p></section>';
  }

  /* QR ของฉัน: ข้อความเป็นเลขประจำตัว เหมือนบัตร QR ของ Smart Score */
  var wake = null;
  function showQR() {
    if (!B) return; var d = document.createElement('div'); d.className = 'qr'; d.id = 'qrv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'QR ของฉัน');
    d.innerHTML = '<button class="x" aria-label="ปิด">✕</button><h2>' + esc(B.student.name) + '</h2><div id="qrBox"></div><div class="id">' + esc(B.student.id) + '</div><p style="color:#555;max-width:320px;font-size:14px">ยื่นหน้าจอให้ครูสแกนได้เลย · ถ้าสแกนไม่ติด ลองเพิ่มความสว่างหน้าจอ</p>';
    document.body.appendChild(d);
    try { new QRCode($('qrBox'), { text: String(B.student.id), width: 360, height: 360, correctLevel: QRCode.CorrectLevel.M }); } catch (e) { $('qrBox').textContent = 'สร้าง QR ไม่ได้'; }
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { wake = w; }).catch(function () {}); } catch (e) {}
    d.querySelector('.x').onclick = closeQR; d.querySelector('.x').focus();
  }
  function closeQR() { var d = $('qrv'); if (d) d.remove(); try { if (wake) wake.release(); } catch (e) {} wake = null; }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeQR(); });

  /* เข้าครั้งเดียวใช้ร่วมกับ ProofQuiz: จำที่ bj1learn.me · "เครื่องนี้ใช้หลายคน" จำเฉพาะแท็บนี้ (pq-me own:1) */
  function ssOwn() { try { var k = JSON.parse(sessionStorage.getItem('pq-me') || 'null'); return k && k.own && k.sid && k.pin ? { code: k.sid, pin: k.pin, own: 1 } : null; } catch (e) { return null; } }
  function keepMe(own) {
    try { sessionStorage.setItem('pq-me', JSON.stringify(own ? { sid: ME.code, pin: ME.pin, own: 1 } : { sid: ME.code, pin: ME.pin, v: 2 })); } catch (e) {}
    if (own) { ME.own = 1; ls(LS_ME, null); ls(LS_VIEW, null); } else ls(LS_ME, { code: ME.code, pin: ME.pin });
  }
  function saveView() { if (ME && !ME.own) ls(LS_VIEW, { v: VIEW, at: AT, code: ME.code }); }
  function logout() { closeQR(); try { sessionStorage.removeItem('pq-me'); localStorage.removeItem('ssv4_student_v1'); } catch (e) {} ME = null; VIEW = null; B = null; ls(LS_ME, null); ls(LS_VIEW, null); ls(LS_SEEN, null); TAB = 'home'; render(); }

  /* หน้าทางลัดของครูแต่ละท่าน (?t=slug) เมื่อยังไม่เข้าระบบ */
  function loadPage() {
    var K = 'kruaof.page.' + T, c = ls(K); renderLogin(c || { title: 'ห้องเรียน|…', links: [] });
    if (DEMO) return;
    rpc('cr_public_page', { p_slug: T }).then(function (p) {
      if (p && p.error) { ls(K, null); return renderLogin({ title: 'ไม่พบ|หน้านี้', links: [] }); }
      ls(K, p); if (!ME) renderLogin(p);
    }).catch(function () {});
  }


  /* ---------- รู้ทันทีเมื่อครูสแกนตรวจงาน: ถามลายเซ็นคะแนนทุกไม่กี่วินาทีขณะเปิดแอป ---------- */
  var PING = { sig: null, code: '', busy: false, t: 0, active: Date.now() };
  function scoreMap(v) {
    var m = {}; ((v && v.subjects) || []).forEach(function (sj) {
      var A = {}; (sj.assignments || []).forEach(function (a) { A[a.id] = a; });
      Object.keys(sj.scores || {}).forEach(function (id) { var r = sj.scores[id]; m[id] = { r: r, a: A[id] || { title: 'งาน', max: '' }, subj: sj.name }; });
    }); return m;
  }
  function scanOk(items) {
    var el = $('scanOk'); if (!el) { el = document.createElement('div'); el.id = 'scanOk'; el.setAttribute('role', 'status'); el.onclick = function () { el.hidden = true; }; document.body.appendChild(el); }
    var ST = { missing: 'ขาดส่ง', excused: 'ยกเว้น', late: 'ส่งช้า' };
    el.innerHTML = '<div class="so-ic" aria-hidden="true">✓</div><div class="so-tx"><b>ครูบันทึกงานของคุณแล้ว</b>' +
      items.slice(0, 4).map(function (x) {
        var r = x.r, sc = r.st === 'missing' || r.st === 'excused' ? ST[r.st] : (r.score == null ? 'ส่งแล้ว' : r.score + (x.a.max !== '' ? '/' + x.a.max : '') + ' คะแนน' + (r.st === 'late' ? ' (ส่งช้า)' : ''));
        return '<span>' + esc(x.a.title) + ' · ' + esc(sc) + '</span>';
      }).join('') + (items.length > 4 ? '<span>และอีก ' + (items.length - 4) + ' งาน</span>' : '') + '</div>';
    el.className = items.some(function (x) { return x.r.st === 'missing'; }) && items.every(function (x) { return x.r.st === 'missing' || x.r.st === 'excused'; }) ? 'warn' : '';
    el.hidden = false; void el.offsetWidth; el.classList.add('show');
    try { if (navigator.vibrate) navigator.vibrate([140, 80, 140]); } catch (e) {}
    try { var C = window.AudioContext || window.webkitAudioContext; if (C) { var ac = PING.ac || (PING.ac = new C()); if (ac.state === 'suspended') ac.resume();
      [880, 1320].forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g); g.connect(ac.destination);
        var t0 = ac.currentTime + i * .12; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.18, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .11); o.start(t0); o.stop(t0 + .12); }); } } catch (e) {}
    clearTimeout(PING.hide); PING.hide = setTimeout(function () { el.hidden = true; }, 7000);
  }
  function pingOnce() {
    if (DEMO || !ME || ME.own || document.hidden || PING.busy || LOADING) return;
    if (PING.code !== ME.code) { PING.code = ME.code; PING.sig = null; }
    PING.busy = true;
    rpc('cr_student_stamp', { p_code: ME.code, p_pin: ME.pin }).then(function (r) {
      if (!r || r.error) return;
      var sig = r.t + ':' + r.n;
      if (PING.sig === null) { PING.sig = sig; return; }
      if (sig === PING.sig) return;
      PING.sig = sig; PING.active = Date.now();
      var before = scoreMap(VIEW), fresh = r.last && r.now - r.last.at < 120000;
      return getView(ME.code, ME.pin).then(function (v) {
        if (!v || v.error) return;
        setView(v); saveView(); render();
        if (!fresh) return;
        var after = scoreMap(v), ch = [];
        Object.keys(after).forEach(function (id) { var o = before[id], n = after[id]; if (!o || o.r.score !== n.r.score || o.r.st !== n.r.st) ch.push(n); });
        if (ch.length) scanOk(ch);
      });
    }).catch(function () {}).then(function () { PING.busy = false; });
  }
  (function loop() {
    var idle = Date.now() - PING.active;
    setTimeout(function () { pingOnce(); loop(); }, idle < 15 * 60e3 ? 3000 : 10000);
  })();
  ['pointerdown', 'keydown', 'visibilitychange'].forEach(function (e) { document.addEventListener(e, function () { if (!document.hidden) PING.active = Date.now(); }, { passive: true }); });

  /* ---------- เริ่ม ---------- */
  ME = ssOwn() || ls(LS_ME); SUBJ = ls(LS_SUBJ) || '';
  if (ME && ME.code && ME.pin && goNext()) return;
  if (ME && !(ME.code && ME.pin)) ME = null;
  var cache = ls(LS_VIEW);
  if (ME && cache && cache.code === ME.code && cache.v) setView(cache.v, cache.at);
  render();
  if (ME) refresh(true);
  var lastHide = 0;
  document.addEventListener('visibilitychange', function () { if (document.hidden) { lastHide = Date.now(); return; } var now = ssOwn() || ls(LS_ME); if (!DEMO && (ME ? !now || now.code !== ME.code : !!now)) return location.reload(); if (ME && Date.now() - lastHide > 60e3) refresh(true); });
})();
