/* BJ1 Smart Learn — แอปนักเรียน (aofnattakit.github.io/go/)
   ข้อมูล: cr_student_view (เลขประจำตัว + PIN) จากฐานข้อมูลกลางของ BJ1 Smart Score
   คะแนน/เกรด/ส่งช้า/จิตพิสัย คิดด้วย sc/grade-core.js ซึ่งคัดลอกสูตรจาก Smart Score ตรง ๆ (tools/build_grade_core.py)
   ?t=<slug> ยังเป็นหน้าทางลัดของครูแต่ละท่าน (แสดงเมื่อยังไม่เข้าระบบ) */
(function () {
  'use strict';
  var SB = 'https://owwrfnqrvjxpaidphwcp.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_H0qDyh4MvQf264xqQj6Mvw_szNdH2vv';
  var FN = 'https://owwrfnqrvjxpaidphwcp.supabase.co/functions/v1/proofquiz';
  var LS_ME = 'bj1learn.me', LS_VIEW = 'bj1learn.view', LS_SEEN = 'bj1learn.seen', LS_SUBJ = 'bj1learn.subj';
  var DEMO = !!window.SL_DEMO;
  var COLOR = { pre: '#2b86ea', mid: '#f3771d', post: '#8047ba', final: '#e0457b', att: '#12a58f' };
  var PARTS = ['pre', 'mid', 'post', 'final', 'att'];
  var T = (new URLSearchParams(location.search).get('t') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');

  var ME = null, VIEW = null, B = null, AT = 0, ERR = '', LOADING = false, TAB = 'home', SUBJ = '', PTS = '';
  var LS_TIER = 'bj1learn.tier', LS_PTS = 'bj1learn.pts';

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
    sync: svg('<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8"/><path d="M21 4v5h-5M3 20v-5h5"/>'),
    card: svg('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>')
  };

  /* ---------- เรียกฐานข้อมูล ---------- */
  function rpc(fn, body) {
    return fetch(SB + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && (j.message || j.hint)) || 'HTTP ' + r.status); return j; }); });
  }
  function getView(code, pin) {
    if (DEMO) return new Promise(function (ok, no) { setTimeout(function () { (code === window.SL_DEMO.code && pin === window.SL_DEMO.pin) ? ok(mergePts(window.SL_DEMO.view(), window.SL_DEMO.pts ? window.SL_DEMO.pts() : null)) : ok({ error: 'PIN ไม่ถูกต้อง' }); }, 350); });
    return rpc('cr_student_view', { p_code: code, p_pin: pin }).then(function (v) {
      if (!v || v.error) return v;
      /* บัตรสะสมแต้ม: ยอดแต้ม + คะแนนเสริม/คูปองที่ครูอนุมัติแล้ว (สูตรเกรดใช้ร่วมกับ Smart Score) · โหลดไม่ได้ก็ยังเห็นคะแนนปกติ */
      /* ถ่ายรูปส่งงาน: สถานะรูปของแต่ละงาน · โหลดไม่ได้ใช้ของเดิม */
      var ph = rpc('cr_ph_me', { p_code: code, p_pin: pin }).then(function (p) { v.ph = p && p.items || {}; }, function () { v.ph = VIEW && VIEW.ph || {}; });
      return rpc('cr_pt_me', { p_code: code, p_pin: pin }).then(function (p) { return mergePts(v, p); }, function () { return mergePts(v, VIEW && VIEW.pt ? { subjects: VIEW.pt } : null); })
        .then(function (r) { return ph.then(function () { return r; }); });
    });
  }
  function mergePts(v, p) {
    if (!v || v.error) return v;
    v.pt = p && !p.error && p.subjects ? p.subjects : [];
    var m = {}; v.pt.forEach(function (x) { m[x.id] = x; });
    (v.subjects || []).forEach(function (x) { var q = m[x.id]; x.bonus = q ? q.bonus : 0; x.cp = q ? q.cp : []; });
    return v;
  }
  function setView(v, at) {
    VIEW = v; AT = at || Date.now();
    try { B = SLGrade.build(v); } catch (e) { B = null; ERR = 'แสดงคะแนนไม่ได้ กรุณาแจ้งครู'; console.error(e); }
    if (B && !B.subjects.some(function (s) { return s.id === SUBJ; })) SUBJ = B.subjects[0] ? B.subjects[0].id : '';
  }
  var AGAIN = false, GEN = 0;   // GEN: เพิ่มทุกครั้งที่แลก/ยกเลิก กันข้อมูลเก่าที่โหลดค้างอยู่มาทับ
  function refresh(silent) {
    if (!ME) return; if (LOADING) { AGAIN = true; return; } LOADING = true; AGAIN = false; ERR = ''; paintSync();
    var g0 = GEN;
    getView(ME.code, ME.pin).then(function (v) {
      if (g0 !== GEN) { AGAIN = true; return; }
      if (v && v.error) {
        if (/ไม่พบเลขประจำตัว|PIN ไม่ถูกต้อง/.test(v.error)) { logout(); toast('กรุณาเข้าสู่ระบบใหม่: ' + v.error); return; }
        throw new Error(v.error);
      }
      phNews(VIEW && VIEW.ph, v.ph); setView(v); saveView();
      if (!silent) toast('อัปเดตข้อมูลล่าสุดแล้ว');
    }).catch(function (e) {
      ERR = navigator.onLine === false ? 'ไม่มีอินเทอร์เน็ต แสดงข้อมูลที่จำไว้' : 'โหลดข้อมูลใหม่ไม่ได้ แสดงข้อมูลที่จำไว้';
      if (!silent) toast(ERR);
    }).then(function () { LOADING = false; render(); if (AGAIN) refresh(true); });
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
    var ph = phOf(it); if (ph && phCan(it)) return '<button type="button" class="cd go" data-ph="' + esc(it.a.id) + '">' + (ph.st === 'back' ? 'ครูให้แก้ · ส่งใหม่' : '📷 ส่งรูป' + (it.past ? ' (เลยกำหนด)' : it.days != null && it.days <= 3 ? ' · ' + (it.days ? 'อีก ' + it.days + ' วัน' : 'วันนี้') : '')) + '</button>';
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
      '<div class="brand"><img class="logo" src="icon-192.png?v=3" alt="" width="52" height="52"><div><h1>BJ1 Smart <span>Learn</span></h1><div class="sub">คะแนน · งานค้าง · การเข้าเรียน · ประกาศ ในแอปเดียว</div></div></div>' + (NEXT ? '<div class="nx">📝 เข้าสู่ระบบก่อน แล้วจะพาไปหน้าข้อสอบ</div>' : '') +
      '<form class="card" id="lf" autocomplete="on"><div class="fld"><label for="lc">เลขประจำตัวนักเรียน</label><input id="lc" name="username" inputmode="numeric" autocomplete="username" maxlength="12" required></div>' +
      '<div class="fld"><label for="lp">PIN 4 หลัก</label><input id="lp" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" required></div>' +
      '<label class="own"><input type="checkbox" id="lo1"> <span>เครื่องนี้ใช้หลายคน <small>ปิดแล้วไม่จำ</small></span></label><button class="btn" id="lb">เข้าสู่ระบบ</button><p class="err" id="le" role="alert"></p>' +
      '<p class="note">PIN อยู่บนบัตร QR ที่ครูแจก · ลืม PIN ให้แจ้งครูประจำวิชา<br>เข้าครั้งเดียว ใช้ได้ทั้ง Smart Learn และ ProofQuiz</p></form>' +
      '<button type="button" class="insb" data-bj1-install="one"' + insHide() + '>📲 ติดตั้งแอปลงเครื่อง</button>' +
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
    if (TAB === 'card' && !ptSubs().length) TAB = 'home';
    var body = TAB === 'score' ? pScore() : TAB === 'news' ? pNews() : TAB === 'me' ? pMe() : TAB === 'card' ? pCard() : pHome();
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
    var tabs = [['home', 'หน้าแรก', IC.home], ['score', 'คะแนน', IC.score]].concat(ME && VIEW && ptSubs().length ? [['card', 'บัตรแต้ม', IC.card]] : []).concat([['news', 'ประกาศ', IC.bell], ['me', 'ฉัน', IC.me]]);
    $('nav').innerHTML = '<div class="in" style="grid-template-columns:repeat(' + tabs.length + ',1fr)">' + tabs.map(function (x) {
      return '<button data-tab="' + x[0] + '" class="' + (TAB === x[0] ? 'on' : '') + '"' + (TAB === x[0] ? ' aria-current="page"' : '') + '>' + x[2] + x[1] + (x[0] === 'news' && n && TAB !== 'news' ? '<span class="bd">' + n + '</span>' : '') + (x[0] === 'home' && ex ? '<span class="bd" aria-label="ข้อสอบที่ยังไม่ได้สอบ ' + ex + ' รอบ">' + ex + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    $('nav').querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { go(b.dataset.tab); }; });
  }
  function go(t, subj) { TAB = t; if (subj) { SUBJ = subj; ls(LS_SUBJ, subj); } render(); window.scrollTo(0, 0); }
  function bind() {
    document.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go, b.dataset.s); }; });
    document.querySelectorAll('[data-subj]').forEach(function (b) { b.onclick = function () { SUBJ = b.dataset.subj; ls(LS_SUBJ, SUBJ); render(); }; });
    var q = $('qrb'); if (q) q.onclick = showQR;
    bindCard();
    document.querySelectorAll('[data-ph]').forEach(function (b) { b.onclick = function () { phOpen(b.dataset.ph); }; });
    document.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { FILTER = b.dataset.f; render(); }; });
    document.querySelectorAll('[data-jump]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var t = $(a.dataset.jump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
    var ix = $('insX'); if (ix) ix.onclick = function (e) { e.stopPropagation(); e.preventDefault(); ls(LS_INS, Date.now()); ix.parentElement.remove(); };
    var ib = document.querySelector('.insbar'); if (ib) ib.onkeydown = function (e) { if (e.target === ib && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); BJ1Install.open(); } };
    var wi = $('wif'); if (wi) wi.onclick = whatIf;
    var o = $('out'); if (o) o.onclick = function () { logout(); toast('ออกจากระบบแล้ว'); };
    var th = $('theme'); if (th) th.onclick = function () { var d = document.documentElement, n = d.dataset.theme === 'dark' ? 'light' : 'dark'; d.dataset.theme = n; try { localStorage.setItem('kruaof.theme', n); } catch (e) {} render(); };
  }

  /* ติดตั้งแอป (sc/install.js): แถบชวนในหน้าแรก ปิดแล้วไม่ขึ้นอีก 14 วัน · เครื่องที่ใช้หลายคนไม่ชวน */
  var LS_INS = 'bj1learn.ins';
  function insOn() { return !!window.BJ1Install && !BJ1Install.installed(); }
  function insHide() { return insOn() ? '' : ' hidden'; }
  function insBanner() {
    if (!insOn() || ME.own || Date.now() - (+ls(LS_INS) || 0) < 14 * 864e5) return '';
    return '<div class="insbar" data-bj1-install="one" role="button" tabindex="0"><span aria-hidden="true">📲</span><span class="t"><b>ติดตั้งแอปลงเครื่อง</b><small>เปิดจากหน้าจอโฮมได้เลย ไม่ต้องหาลิงก์</small></span><button type="button" id="insX" aria-label="ปิด ไม่ต้องชวน">✕</button></div>';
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
    return insBanner() + hero + ptTeaser() + list + subs + news;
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
    }).join('') + (g.parts.bonus && g.parts.bonus.pts ? '<div class="part pbonus"><div class="h"><i class="dot" style="background:var(--gold)"></i><b>คะแนนเสริม · บัตรสะสมแต้ม</b><span class="v"><b>+' + g.parts.bonus.pts + '</b></span></div></div>' : '') + '</section>';
    var pend = function (it) { return !it.done && !(it.r && it.r.st === 'excused'); };
    var nW = s.items.filter(function (it) { return pend(it) && !examOf(it); }).length, nE = s.items.filter(function (it) { var x = examOf(it); return x && x.st !== 'done'; }).length;
    var keep = function (it) { if (FILTER === 'work') return pend(it) && !examOf(it); if (FILTER === 'exam') { var x = examOf(it); return !!x && x.st !== 'done'; } return true; };
    var items = s.items.filter(keep), fbar = '<div class="chips fl" role="group" aria-label="กรองชิ้นงาน">' + [['all', 'ทั้งหมด'], ['work', 'ค้างส่ง · ' + nW], ['exam', 'ยังไม่ได้สอบ · ' + nE]].map(function (f) {
      return '<button class="chip sm' + (FILTER === f[0] ? ' on' : '') + '" data-f="' + f[0] + '" aria-pressed="' + (FILTER === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>';
    var chart = '<section class="card"><h2>คะแนนรายชิ้นงาน <small>' + s.items.length + ' ชิ้น</small></h2>' + fbar + (items.length ? SLGrade.TYPES.map(function (t) {
      var L = items.filter(function (it) { return it.a.type === t; }); if (!L.length) return ''; var p = g.parts[t];
      return '<div class="grp"><i class="dot" style="background:' + COLOR[t] + '"></i>' + esc(SLGrade.TYPE_NAME[t]) + '<span class="sub">' + p.pts + ' / ' + p.w + ' คะแนน</span></div>' + L.map(function (it) {
        var a = it.a, pct = it.got != null && a.max ? Math.min(100, it.got / a.max * 100) : 0;
        var ex = examOf(it), tag = ex && it.r && it.r.st === 'missing' ? '<span class="st missing">ขาดสอบ</span>' : ex && ex.st !== 'done' && !it.r ? '<span class="st no">ยังไม่ได้สอบ</span>' + (ex.st === 'open' ? ' <a class="st go" href="' + esc(examUrl(ex.e)) + '">ไปสอบ ›</a>' : '') : phTag(it) || stTag(it, set);
        return '<div class="hb"><span class="name">' + esc(a.title) + '<small>' + (a.due ? (ex ? 'สอบ ' : 'ส่ง ') + dueLabel(a.due) + ' · ' : '') + tag + (it.r && it.r.at && it.r.st !== 'missing' && it.r.st !== 'excused' ? ' <span class="sent">✓ ' + (ex ? 'สอบเมื่อ ' : 'ส่งเมื่อ ') + esc(atTH(it.r.at)) + '</span>' : '') + '</small></span>' +
          '<span class="sc">' + (it.got != null ? it.got : '—') + '<small>/' + esc(a.max) + '</small>' + (it.pen ? '<span class="pen">หักส่งช้า (เดิม ' + esc(it.raw) + ')</span>' : it.r && it.r.cp && it.r.st === 'late' ? '<span class="pen cp">🎟 ใช้คูปอง ไม่หักคะแนน</span>' : '') + '</span>' +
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
    var wif = nW + nE ? '<button type="button" class="wifb" id="wif"><span aria-hidden="true">🧮</span><span class="t"><b>ลองคิดคะแนน</b><small>ถ้าส่งงานที่เหลือ คะแนนจะเป็นเท่าไร</small></span><span class="go" aria-hidden="true">›</span></button>' : '';
    return chips + sum + wif + parts + chart + beh + att;
  }
  /* ---------- ถ่ายรูปส่งงาน ----------
     รูปถูกย่อในเครื่องก่อนส่ง · ส่งตรงเข้าที่เก็บส่วนตัวด้วยลิงก์ใช้ครั้งเดียว · กติกาทั้งหมดบังคับที่ฐานข้อมูล (cr_ph_*) */
  function phOf(it) { return VIEW && VIEW.ph && VIEW.ph[it.a.id] || null; }
  function phCan(it) { var p = phOf(it), r = it.r; return !!p && p.st !== 'wait' && p.st !== 'done' && !(r && (r.score != null || r.st === 'excused')); }
  function phTag(it) {
    var p = phOf(it); if (!p) return '';
    var b = function (c, t) { return '<button type="button" class="st ' + c + '" data-ph="' + esc(it.a.id) + '">' + t + '</button>'; };
    if (phCan(it)) return p.st === 'back' ? b('go', 'ครูให้แก้ · ส่งใหม่ ›') : (it.r ? '' : '<span class="st no">ยังไม่ส่ง</span> ') + b('go', '📷 ส่งรูป ›');
    if (p.st === 'wait') return b('wait', 'รอครูตรวจ · ดูรูป') + (it.r && it.r.st === 'late' ? ' <span class="st late">ส่งช้า</span>' : '');
    return p.st === 'done' ? b('okp', 'ดูรูปที่ส่ง') : '';
  }
  function phNews(a, b) { if (!a || !b) return; var n = Object.keys(b).filter(function (k) { return b[k].st === 'back' && a[k] && a[k].st !== 'back'; }).length; if (n) toast('ครูส่งงานกลับให้แก้ ' + n + ' ชิ้น'); }
  function phApi(action, payload) {
    payload.code = ME.code; payload.pin = ME.pin;
    return fetch(FN, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: action, payload: payload }) }).then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) { var e = new Error(j && j.error || 'ระบบขัดข้อง ลองใหม่อีกครั้ง'); e.th = 1; throw e; } return j; });
  }
  function phBlob(im, side, q) {
    var k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b) : no(new Error('ย่อรูปไม่ได้')); }, 'image/jpeg', q); });
  }
  function phShrink(f) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('เปิดรูปนี้ไม่ได้')); };
      im.onload = function () {
        phBlob(im, 1800, .75).then(function (b) { return b.size > 1.4e6 ? phBlob(im, 1600, .55) : b; }).then(function (b) {
          return phBlob(im, 320, .6).then(function (t) { URL.revokeObjectURL(u); ok({ b: b, t: t, u: URL.createObjectURL(b) }); }); }).catch(no);
      };
      im.src = u;
    });
  }
  function phPut(url, blob) {   // เน็ตสะดุด: ลองซ้ำ 2 ครั้ง
    var go1 = function (n) { return fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: blob }).then(function (r) { if (!r.ok) throw new Error('up ' + r.status); }).catch(function (e) { if (n >= 2) throw e; return new Promise(function (k) { setTimeout(k, 900 * (n + 1)); }).then(function () { return go1(n + 1); }); }); };
    return go1(0);
  }
  function phOpen(aid) {
    var it = null, sj = null; B.subjects.forEach(function (s) { s.items.forEach(function (x) { if (x.a.id === aid) { it = x; sj = s; } }); });
    if (!it || !phOf(it)) return;
    var p = phOf(it), P = [], busy = false, own = false, d = document.createElement('div');
    d.className = 'sheet ph'; d.id = 'rwSheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'ส่งรูปงาน ' + it.a.title);
    document.body.appendChild(d);
    function shut() { if (busy) { toast('กำลังส่งรูป รอสักครู่'); return; } P.forEach(function (x) { URL.revokeObjectURL(x.u); }); d.remove(); }
    d.onclick = function (e) { if (e.target === d) shut(); };
    var head = '<div class="sh-h"><b>' + esc(it.a.title) + '</b><span class="sub">' + esc(sj.label) + ' · เต็ม ' + esc(it.a.max) + (it.a.due ? ' · ส่ง ' + dueLabel(it.a.due) : '') + '</span><button class="x" aria-label="ปิด">✕</button></div>';
    if (!phCan(it)) {
      d.innerHTML = '<div class="sh-in">' + head + (it.r && it.r.score != null ? '<div class="phsc">' + it.got + '<small>/' + esc(it.a.max) + '</small></div>' + (p.got && p.items.length ? '<p class="sub">' + p.got.map(function (v, k) { return 'ข้อ ' + (k + 1) + ': ' + v + '/' + p.items[k]; }).join(' · ') + '</p>' : '') : '<p class="phw">ส่งแล้ว รอครูตรวจ ยังไม่มีคะแนน</p>') +
        (p.first ? '<p class="sub">ส่งเมื่อ ' + esc(atTH(p.first)) + '</p>' : '') + '<div class="phv" id="phv">กำลังเปิดรูป…</div></div>';
      d.querySelector('.x').onclick = shut;
      if (!p.n) { $('phv').textContent = ''; return; }
      phApi('photo.view', { a: aid }).then(function (j) { if ($('phv')) $('phv').innerHTML = j.urls.map(function (u, i) { return '<img src="' + esc(u) + '" alt="รูปที่ ' + (i + 1) + '">'; }).join(''); }, function (e) { if ($('phv')) $('phv').textContent = e.th ? e.message : 'เปิดรูปไม่ได้ ลองใหม่อีกครั้ง'; });
      return;
    }
    function paint(msg) {
      d.innerHTML = '<div class="sh-in">' + head + (p.st === 'back' ? '<p class="phb">ครูให้แก้: ' + esc(p.why) + '<small>' + (p.first ? 'ส่งใหม่แล้วยังนับเวลาส่งครั้งแรก' : 'ครั้งนี้นับเวลาส่งใหม่') + '</small></p>' : it.past ? '<p class="phb">เลยกำหนดแล้ว ส่งตอนนี้นับเป็นส่งช้า</p>' : '') +
        (P.length < 3 && !busy ? '<div class="phc"><label class="cam"><span aria-hidden="true">📷</span><b>ถ่ายรูป</b><input type="file" id="phCam" accept="image/*" capture="environment"></label><label class="cam g"><span aria-hidden="true">🖼</span><b>เลือกจากเครื่อง</b><input type="file" id="phPick" accept="image/*" multiple></label></div><p class="sub">ให้เห็นทั้งหน้าและตัวหนังสือชัด สูงสุด 3 รูป</p>' : '') +
        (P.length ? '<div class="phv s">' + P.map(function (x, i) { return '<div><img src="' + x.u + '" alt="รูปที่ ' + (i + 1) + '">' + (busy ? '' : '<button type="button" data-d="' + i + '" aria-label="ลบรูปที่ ' + (i + 1) + '">✕</button>') + '</div>'; }).join('') + '</div>' : '') +
        '<label class="pho"><input type="checkbox" id="phOwn"' + (own ? ' checked' : '') + (busy ? ' disabled' : '') + '> งานนี้ฉันทำเอง</label><div class="err" role="alert">' + esc(msg || '') + '</div><button type="button" class="btn" id="phGo"' + (P.length && own && !busy ? '' : ' disabled') + '>' + (busy ? 'กำลังส่ง…' : 'ส่งงาน') + '</button></div>';
      d.querySelector('.x').onclick = shut;
      var add = function (e) { var F = [].slice.call(e.target.files).slice(0, 3 - P.length), er = '';
        F.reduce(function (q, f) { return q.then(function () { return phShrink(f).then(function (x) { P.push(x); }, function (z) { er = z.message; }); }); }, Promise.resolve()).then(function () { if (d.isConnected) paint(er); }); };
      if ($('phCam')) $('phCam').onchange = add; if ($('phPick')) $('phPick').onchange = add;
      d.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { URL.revokeObjectURL(P[+b.dataset.d].u); P.splice(+b.dataset.d, 1); paint(); }; });
      $('phOwn').onchange = function (e) { own = e.target.checked; $('phGo').disabled = !(P.length && own); };
      $('phGo').onclick = send;
    }
    function send() {
      busy = true; paint();
      phApi('photo.start', { a: aid, n: P.length }).then(function (j) {
        return Promise.all(P.map(function (x, i) { return phPut(j.urls[i], x.b); }).concat(phPut(j.thumb, P[0].t).catch(function () {}))).then(function () { return j; });
      }).then(function (j) { return phApi('photo.finish', { id: j.id }).catch(function (e) { if (e.th) throw e; return phApi('photo.finish', { id: j.id }); }); })
        .then(function () { busy = false; shut(); toast('ส่งงานแล้ว รอครูตรวจ'); GEN++; refresh(true); },
          function (e) { busy = false; if (d.isConnected) paint(e.th ? e.message : 'ส่งไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วกดส่งอีกครั้ง รูปยังอยู่ครบ'); if (e.th && /รอครูตรวจ|ครูให้คะแนน|ครูตรวจ/.test(e.message)) refresh(true); });
    }
    paint(); d.querySelector('.x').focus();
  }

  /* ---------- ลองคิดคะแนน: ใส่คะแนนสมมติ แล้วคิดด้วยสูตรเดียวกับ Smart Score (SLGrade.build) บนสำเนาข้อมูล
     ไม่บันทึก ไม่ส่งไปที่ใด · งานเลยกำหนดคิดเป็นส่งช้าตามกติกาครู · ข้อสอบคิดเป็นปกติ (ProofQuiz ลงคะแนนเป็น ok เสมอ) ---------- */
  function wifCalc(sid, vals) {
    var v = JSON.parse(JSON.stringify(VIEW)), sj = v.subjects.filter(function (x) { return String(x.id) === String(sid); })[0];
    var cur = B.subjects.filter(function (x) { return x.id === sid; })[0], d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    var now = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':00';
    sj.scores = sj.scores || {};
    cur.items.forEach(function (it) { if (vals[it.a.id] == null) return; sj.scores[it.a.id] = { score: vals[it.a.id], st: it.past && !examOf(it) ? 'late' : 'ok', at: now, note: '' }; });
    return SLGrade.build(v).subjects.filter(function (x) { return x.id === sid; })[0];
  }
  function whatIf() {
    var s = B.subjects.filter(function (x) { return x.id === SUBJ; })[0] || B.subjects[0], sid = s.id, vals = {}, from = s.g;
    var L = s.items.filter(function (it) { return !it.done && !(it.r && it.r.st === 'excused'); });
    var d = document.createElement('div'); d.className = 'sheet wif'; d.id = 'rwSheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'ลองคิดคะแนน');
    d.innerHTML = '<div class="sh-in"><div class="sh-h"><b>ลองคิดคะแนน</b><span class="sub">' + esc(s.label) + '</span><button class="x" aria-label="ปิด">✕</button></div>' +
      '<div class="wsum" id="wSum" aria-live="polite"></div><p class="wnote">คะแนนสมมติ ไม่ถูกบันทึก คะแนนจริงไม่เปลี่ยน</p>' +
      '<div class="wact"><button class="pill o sm" id="wFull">ใส่เต็มทุกชิ้น</button><button class="pill o sm" id="wClr">ล้าง</button></div>' +
      L.map(function (it, i) {
        var ex = examOf(it), late = it.past && !ex && it.a.latePolicy !== 'none' && (s.settings.late || {}).mode !== 'none';
        return '<div class="wi"><label for="w' + i + '"><b>' + esc(it.a.title) + '</b><small>' + esc(SLGrade.TYPE_NAME[it.a.type] || '') + (late ? ' · <span class="lt">เลยกำหนด คิดแบบส่งช้า</span>' : '') + '</small></label>' +
          '<span class="wn"><button type="button" data-w="-1" data-i="' + i + '" aria-label="ลดคะแนน ' + esc(it.a.title) + '">−</button><input id="w' + i + '" data-i="' + i + '" type="number" inputmode="numeric" min="0" max="' + esc(it.a.max) + '" step="1" placeholder="–"><button type="button" data-w="1" data-i="' + i + '" aria-label="เพิ่มคะแนน ' + esc(it.a.title) + '">+</button><small>/' + esc(it.a.max) + '</small></span></div>';
      }).join('') + '</div>';
    document.body.appendChild(d);
    var inp = function (i) { return d.querySelector('input[data-i="' + i + '"]'); };
    function paint() {
      var n = Object.keys(vals).length, r = n ? wifCalc(sid, vals) : s, g = r.g, df = g.total - from.total, W = from.wsum || 1;
      var full = L.filter(function (it) { return vals[it.a.id] > 0 && g.raw && g.parts[it.a.type].got > g.parts[it.a.type].w; });
      $('wSum').innerHTML = '<div class="wr"><span>ตอนนี้<b>' + from.total + '</b></span><span class="ar" aria-hidden="true">→</span><span class="to">ถ้าได้ตามนี้<b>' + g.total + '</b></span><span class="of">จาก ' + from.wsum + (n && df ? '<b class="' + (df > 0 ? 'up' : 'dn') + '">' + (df > 0 ? '+' : '−') + Math.abs(df) + '</b>' : '') + '</span></div>' +
        '<div class="wbar"><i class="a" style="width:' + Math.min(100, Math.max(from.total, g.total) / W * 100) + '%"></i><i class="b" style="width:' + Math.min(100, Math.min(from.total, g.total) / W * 100) + '%"></i></div>' +
        (full.length ? '<p class="sub">' + esc(SLGrade.TYPE_NAME[full[0].a.type]) + 'เต็ม ' + g.parts[full[0].a.type].w + ' คะแนนแล้ว ส่วนที่เกินไม่นับ</p>' : !n ? '<p class="sub">ใส่คะแนนที่คิดว่าจะได้ในงานด้านล่าง</p>' : '');
    }
    function set(i, x) { var it = L[i]; if (x === '' || x == null || isNaN(x)) delete vals[it.a.id]; else vals[it.a.id] = Math.max(0, Math.min(Number(it.a.max) || 0, Math.round(Number(x)))); }
    function sync(i) { var v = vals[L[i].a.id]; inp(i).value = v == null ? '' : v; }
    L.forEach(function (it, i) { var e = inp(i); e.oninput = function () { set(i, e.value); paint(); }; e.onblur = function () { sync(i); }; });
    d.querySelectorAll('[data-w]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.i, v = vals[L[i].a.id]; set(i, v == null ? (b.dataset.w === '1' ? 1 : 0) : v + +b.dataset.w); sync(i); paint(); }; });
    $('wFull').onclick = function () { L.forEach(function (it, i) { set(i, it.a.max); sync(i); }); paint(); };
    $('wClr').onclick = function () { vals = {}; L.forEach(function (it, i) { sync(i); }); paint(); };
    d.querySelector('.x').onclick = function () { d.remove(); }; d.onclick = function (e) { if (e.target === d) d.remove(); };
    paint(); d.querySelector('.x').focus();
  }
  function donut(b, pts, w) {
    var seg = [[b.ok, '#14a38b'], [b.late, '#f0a33a'], [b.miss, '#e04b4b'], [b.pend, '#c9dced']], tot = seg.reduce(function (n, x) { return n + x[0]; }, 0), r = 46, c = 2 * Math.PI * r, off = 0;
    var arcs = tot ? seg.filter(function (x) { return x[0]; }).map(function (x) { var len = x[0] / tot * c, s = '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + x[1] + '" stroke-width="16" stroke-dasharray="' + Math.max(0, len - 2).toFixed(1) + ' ' + c.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 60 60)"/>'; off += len; return s; }).join('')
      : '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="var(--ring)" stroke-width="16"/>';
    return '<svg viewBox="0 0 120 120" role="img" aria-label="จิตพิสัย ' + pts + ' จาก ' + w + '">' + arcs + '<text x="60" y="64" text-anchor="middle">' + pts + '</text><text x="60" y="82" text-anchor="middle" class="s">จาก ' + w + '</text></svg>';
  }

  /* ---------- บัตรสะสมแต้ม Smart Learn ---------- */
  var TIERS = [{ k: 'silver', en: 'SILVER', th: 'ระดับเงิน' }, { k: 'gold', en: 'GOLD', th: 'ระดับทอง' }, { k: 'plat', en: 'PLATINUM', th: 'ระดับแพลทินัม' }];
  var RW = { bonus: { ic: '⭐', t: 'คะแนนเสริม 1 คะแนน', d: 'บวกเข้าคะแนนรวมของวิชานี้' }, late: { ic: '🎟', t: 'คูปองส่งช้าไม่หักคะแนน', d: 'เลือกงานที่ส่งช้า 1 ชิ้น' }, retake: { ic: '🔁', t: 'คูปองสอบซ่อม ProofQuiz', d: 'ทำข้อสอบเพิ่มได้อีก 1 ครั้ง' } };
  function ptSubs() { return (VIEW && VIEW.pt) || []; }
  function ptCur() { var L = ptSubs(); if (!PTS) PTS = ls(LS_PTS) || ''; return L.filter(function (x) { return x.id === PTS; })[0] || L[0]; }
  function tierOf(p) {
    var c = p.cfg || {}, g = +c.gold || 300, pl = +c.plat || 700, i = p.earned >= pl ? 2 : p.earned >= g ? 1 : 0;
    return { i: i, t: TIERS[i], lo: [0, g, pl][i], hi: i < 2 ? [g, pl][i] : null, nx: i < 2 ? TIERS[i + 1] : null };
  }
  function subLabel(p) { return (p.code ? p.code + ' ' : '') + p.name; }
  function cardHtml(p, mini) {
    var T = tierOf(p), s = B.student, last4 = String(s.id).slice(-4).padStart(4, '0');
    var front = '<div class="pc-f"><i class="pc-r1"></i><i class="pc-r2"></i>' +
      '<div class="pc-top"><div><b class="pc-br">BJ1 Smart Learn</b><small>บัตรสะสมแต้ม</small></div><div class="pc-tier"><b>' + T.t.en + '</b><small>' + T.t.th + '</small></div></div>' +
      '<div class="pc-mid"><span class="pc-chip" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="pc-nfc" aria-hidden="true">)))</span>' +
        '<div class="pc-bal"><small>แต้มคงเหลือ</small><b>' + p.bal.toLocaleString('th-TH') + '</b></div></div>' +
      '<div class="pc-bot"><div class="pc-no">BJ1 •••• •••• ' + esc(last4) + '</div><div class="pc-row"><div><b>' + esc(s.name) + '</b><small>' + esc(s.cls) + ' · ' + esc(subLabel(p)) + '</small></div>' +
        '<div class="pc-tot"><small>สะสมทั้งหมด</small><b>' + p.earned.toLocaleString('th-TH') + '</b></div></div></div></div>';
    if (mini) return '<div class="pcard mini t-' + T.t.k + '"><div class="pc-in">' + front + '</div></div>';
    var back = '<div class="pc-b"><i class="pc-stripe"></i><div class="pc-qrw"><div id="pcQR" class="pc-qr"></div><div><b>สแกนรับแต้ม</b><small>ยื่นด้านนี้ให้ครูสแกน<br>เพื่อรับแต้มพิเศษ</small><span class="mono">' + esc(s.id) + '</span></div></div></div>';
    return '<button class="pcard t-' + T.t.k + '" id="pcard" aria-label="บัตรสะสมแต้ม ' + T.t.th + ' แต้มคงเหลือ ' + p.bal + ' แตะเพื่อพลิกดู QR"><div class="pc-in">' + front + back + '</div></button>';
  }
  function ptTeaser() {
    var p = ptCur(); if (!p) return '';
    var T = tierOf(p);
    return '<button class="ptea" data-go="card">' + cardHtml(p, true) + '<span class="t"><b>บัตรสะสมแต้ม · ' + T.t.th + '</b><span class="sub">' + esc(subLabel(p)) + '</span><span class="v">' + p.bal.toLocaleString('th-TH') + ' <small>แต้ม</small></span></span><span class="go">›</span></button>';
  }
  function pCard() {
    var L = ptSubs(), p = ptCur(); if (!p) return '<div class="card empty"><b>ยังไม่มีบัตรสะสมแต้ม</b>เมื่อครูเปิดระบบแต้มในวิชาใด บัตรจะขึ้นที่นี่</div>';
    PTS = p.id;
    var T = tierOf(p), c = p.cfg || {}, chips = L.length > 1 ? '<div class="chips" role="tablist">' + L.map(function (x) { return '<button class="chip' + (x.id === p.id ? ' on' : '') + '" role="tab" aria-selected="' + (x.id === p.id) + '" data-pts="' + esc(x.id) + '">' + esc(x.name) + '</button>'; }).join('') + '</div>' : '';
    var prev = (ls(LS_TIER) || {})[p.id], up = prev != null && T.i > prev;
    var pct = T.hi ? Math.max(0, Math.min(100, Math.round((p.earned - T.lo) / (T.hi - T.lo) * 100))) : 100;
    var prog = '<div class="pc-prog"><div class="h"><span>' + (T.hi ? 'อีก <b>' + (T.hi - p.earned).toLocaleString('th-TH') + '</b> แต้ม เลื่อนเป็น' + T.nx.th.replace('ระดับ', '') : 'ระดับสูงสุดแล้ว สุดยอด! 🏆') + '</span><span>' + pct + '%</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>';
    var pend = p.log.filter(function (x) { return x.kind === 'redeem' && x.st === 'pending'; });
    var act = '<div class="pc-act"><button class="btn" id="pcRedeem"' + (p.on ? '' : ' disabled') + '>🎁 แลกแต้ม</button><button class="pill o" id="pcFlip">▦ QR รับแต้ม</button></div>' + (p.on ? '' : '<p class="sub" style="margin:8px 2px 0">ครูปิดการแลกแต้มของวิชานี้ไว้ชั่วคราว</p>');
    var pendH = pend.length ? '<section class="card"><h2>รอครูอนุมัติ <small>' + pend.length + ' รายการ</small></h2>' + pend.map(function (x) {
      return '<div class="plog"><span class="t"><b>' + esc(x.label) + '</b><span class="sub">ขอเมื่อ ' + esc(atTH(x.at)) + '</span></span><span class="v m">' + x.pts + '</span><button class="pill o sm" data-pcan="' + esc(x.id) + '">ยกเลิก</button></div>'; }).join('') + '</section>' : '';
    var rule = function (ic, t, v) { return v ? '<li><span>' + ic + '</span>' + t + '<b>+' + v + '</b></li>' : ''; };
    var rules = '<section class="card"><h2>ได้แต้มจากอะไรบ้าง</h2><ul class="prules">' + rule('✅', 'ส่งงานตรงเวลา', c.ontime) + rule('⚡', 'ส่งก่อนกำหนดอย่างน้อย 1 วัน', c.early) + rule('🔥', 'ส่งตรงเวลาติดกันครบ ' + (c.streakN || 5) + ' งาน', c.streak) +
      rule('🧪', 'ProofQuiz คะแนนเต็ม', c.qFull) + rule('🎯', 'ProofQuiz ได้ตั้งแต่ 80%', c.q80) + '<li><span>👩‍🏫</span>ครูให้แต้มพิเศษ (ตอบคำถาม ช่วยเพื่อน จิตอาสา)<b>✓</b></li></ul>' +
      '<p class="sub" style="margin:8px 0 0">ส่งช้าหรือขาดส่งไม่ได้แต้ม · ระดับบัตรนับจากแต้มสะสมทั้งหมด แลกแต้มแล้วระดับไม่ลด</p></section>';
    var hist = p.log.filter(function (x) { return x.st !== 'pending'; });
    var histH = '<section class="card"><h2>ประวัติแต้ม <small>' + hist.length + ' รายการ</small></h2>' + (hist.length ? hist.slice(0, 40).map(function (x) {
      var rj = x.st === 'rejected';
      return '<div class="plog' + (rj ? ' rj' : '') + '"><span class="t"><b>' + esc(x.label) + '</b><span class="sub">' + esc(atTH(x.at)) + (rj ? ' · ครูไม่อนุมัติ คืนแต้มแล้ว' : '') + '</span></span><span class="v ' + (x.pts < 0 ? 'm' : 'p') + '">' + (x.pts > 0 ? '+' : '') + x.pts + '</span></div>';
    }).join('') : '<div class="empty">ยังไม่มีแต้ม ส่งงานให้ตรงเวลาเพื่อเริ่มสะสม</div>') + '</section>';
    var o = {}; o[p.id] = T.i; ls(LS_TIER, Object.assign(ls(LS_TIER) || {}, o));
    if (up) setTimeout(function () { toast('🎉 ยินดีด้วย! เลื่อนเป็นบัตร' + T.t.th.replace('ระดับ', '') + ' แล้ว'); }, 400);
    return chips + '<div class="pcw' + (up ? ' up' : '') + '">' + cardHtml(p) + (up ? '<div class="conf" aria-hidden="true">' + new Array(18).join('<i></i>') + '</div>' : '') + '</div>' + prog + act + pendH + rules + histH;
  }
  function bindCard() {
    document.querySelectorAll('[data-pts]').forEach(function (b) { b.onclick = function () { PTS = b.dataset.pts; ls(LS_PTS, PTS); render(); }; });
    var c = $('pcard'), flip = function () { c.classList.toggle('flip'); var q = $('pcQR'); if (q && !q.firstChild) { try { new QRCode(q, { text: String(B.student.id), width: 300, height: 300, correctLevel: QRCode.CorrectLevel.M }); } catch (e) { q.textContent = 'QR'; } } };
    if (c) c.onclick = flip;
    var f = $('pcFlip'); if (f) f.onclick = function () { if (!c.classList.contains('flip')) flip(); c.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    var r = $('pcRedeem'); if (r) r.onclick = redeemSheet;
    document.querySelectorAll('[data-pcan]').forEach(function (b) { b.onclick = function () {
      if (!confirm('ยกเลิกคำขอนี้? แต้มจะคืนทันที')) return; b.disabled = true;
      ptCall('cr_pt_cancel', { p_id: +b.dataset.pcan }).then(function () { toast('ยกเลิกแล้ว คืนแต้มแล้ว'); refresh(true); }, function (e) { b.disabled = false; toast(e.message); });
    }; });
  }
  function ptCall(fn, args) {
    if (DEMO) return (window.SL_DEMO.ptCall ? window.SL_DEMO.ptCall(fn, args) : Promise.reject(new Error('เดโมแลกจริงไม่ได้')));
    return rpc(fn, Object.assign({ p_code: ME.code, p_pin: ME.pin }, args)).then(function (r) { if (r && r.error) throw new Error(r.error); GEN++; return r; });
  }
  function redeemSheet() {
    var p = ptCur(); if (!p) return; var c = p.cfg || {}, cap = +c.bonusCap, used = (p.bonus || 0) + (p.pendingBonus || 0);
    if (isNaN(cap) || c.bonusCap === '' || c.bonusCap == null) cap = 5;
    var opt = function (k, cost, extra, why) {
      var no = !cost || cost <= 0 ? 'ครูยังไม่เปิด' : why || (p.bal < cost ? 'แต้มไม่พอ (ขาดอีก ' + (cost - p.bal) + ')' : '');
      return '<label class="rw' + (no ? ' off' : '') + '"><input type="radio" name="rw" value="' + k + '"' + (no ? ' disabled' : '') + '><span class="ic">' + RW[k].ic + '</span><span class="t"><b>' + RW[k].t + '</b><small>' + (no ? esc(no) : RW[k].d) + '</small>' + (extra || '') + '</span><span class="c">' + (cost > 0 ? cost : '—') + '<small>แต้ม</small></span></label>';
    };
    var sel = function (k, L) { return L.length ? '<select class="rws" data-for="' + k + '" aria-label="เลือกงาน">' + L.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.title) + '</option>'; }).join('') + '</select>' : ''; };
    var d = document.createElement('div'); d.className = 'sheet'; d.id = 'rwSheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'แลกแต้ม');
    d.innerHTML = '<div class="sh-in"><div class="sh-h"><b>แลกแต้ม</b><span class="sub">คงเหลือ ' + p.bal.toLocaleString('th-TH') + ' แต้ม · ' + esc(subLabel(p)) + '</span><button class="x" aria-label="ปิด">✕</button></div>' +
      opt('bonus', +c.bonusCost, '<small>แลกแล้ว ' + used + ' / ' + cap + ' คะแนน (เทอมนี้)</small>', used >= cap ? 'แลกครบ ' + cap + ' คะแนนแล้ว' : '') +
      opt('late', +c.lateCost, sel('late', p.lateList || []), (p.lateList || []).length ? '' : 'ไม่มีงานที่ส่งช้า') +
      opt('retake', +c.retakeCost, sel('retake', p.quizList || []), (p.quizList || []).length ? '' : 'วิชานี้ยังไม่มีชุดสอบ ProofQuiz') +
      '<p class="sub" style="margin:10px 2px">ส่งคำขอแล้วรอครูอนุมัติ · ถ้าครูไม่อนุมัติ แต้มคืนอัตโนมัติ</p><div class="err" id="rwErr" aria-live="polite"></div><button class="btn" id="rwOk">ส่งคำขอแลก</button></div>';
    document.body.appendChild(d);
    var close = function () { d.remove(); };
    d.querySelector('.x').onclick = close; d.onclick = function (e) { if (e.target === d) close(); };
    d.querySelectorAll('select').forEach(function (x) { x.onclick = function (e) { e.stopPropagation(); var r = d.querySelector('input[value="' + x.dataset.for + '"]'); if (r && !r.disabled) r.checked = true; }; });
    var first = d.querySelector('input:not([disabled])'); if (first) { first.checked = true; first.focus(); }
    $('rwOk').onclick = function () {
      var r = d.querySelector('input[name="rw"]:checked'), er = $('rwErr');
      if (!r) { er.textContent = 'เลือกของรางวัลก่อน'; return; }
      var k = r.value, s = d.querySelector('select[data-for="' + k + '"]'), b = $('rwOk');
      b.disabled = true; b.textContent = 'กำลังส่ง…'; er.textContent = '';
      ptCall('cr_pt_redeem', { p_subject: p.id, p_reward: k, p_assignment: s ? s.value : null }).then(function () {
        close(); toast('ส่งคำขอแล้ว รอครูอนุมัติ ✓'); refresh(true);
      }, function (e) { er.textContent = e.message || 'ส่งไม่ได้ ลองใหม่'; b.disabled = false; b.textContent = 'ส่งคำขอแลก'; });
    };
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var d = $('rwSheet'); if (d) d.remove(); } });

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
      '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="pill g" id="qrb">▦ แสดง QR ของฉัน</button><button class="pill o" id="theme">' + (document.documentElement.dataset.theme === 'dark' ? '☀️ โหมดสว่าง' : '🌙 โหมดมืด') + '</button><button class="pill o" data-bj1-install="one"' + insHide() + '>📲 ติดตั้งแอป</button></div>' +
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
  function ptBal(v) { return ((v && v.pt) || []).reduce(function (n, x) { return n + (x.earned || 0); }, 0); }
  function ptNewest(v) { var L = []; ((v && v.pt) || []).forEach(function (x) { (x.log || []).forEach(function (y) { if (y.pts > 0) L.push(y); }); }); L.sort(function (a, b) { return a.at < b.at ? 1 : -1; }); return L[0] ? L[0].label : ''; }
  function scanOk(items, pt) {
    var el = $('scanOk'); if (!el) { el = document.createElement('div'); el.id = 'scanOk'; el.setAttribute('role', 'status'); el.onclick = function () { el.hidden = true; }; document.body.appendChild(el); }
    var ST = { missing: 'ขาดส่ง', excused: 'ยกเว้น', late: 'ส่งช้า' };
    el.innerHTML = '<div class="so-ic" aria-hidden="true">' + (items.length ? '✓' : '★') + '</div><div class="so-tx"><b>' + (items.length ? 'ครูบันทึกงานของคุณแล้ว' : 'ได้รับแต้มพิเศษ!') + '</b>' +
      items.slice(0, 4).map(function (x) {
        var r = x.r, sc = r.st === 'missing' || r.st === 'excused' ? ST[r.st] : (r.score == null ? 'ส่งแล้ว' : r.score + (x.a.max !== '' ? '/' + x.a.max : '') + ' คะแนน' + (r.st === 'late' ? ' (ส่งช้า)' : ''));
        return '<span>' + esc(x.a.title) + ' · ' + esc(sc) + '</span>';
      }).join('') + (items.length > 4 ? '<span>และอีก ' + (items.length - 4) + ' งาน</span>' : '') +
      (pt ? '<span class="so-pt">+' + pt.gain + ' แต้ม' + (!items.length && pt.label ? ' · ' + esc(pt.label) : '') + ' 🎉</span>' : '') + '</div>';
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
      var sig = r.t + ':' + r.n + ':' + (r.pt || 0) + ':' + (r.pn || 0);
      if (PING.sig === null) { PING.sig = sig; return; }
      if (sig === PING.sig) return;
      PING.sig = sig; PING.active = Date.now();
      var before = scoreMap(VIEW), fresh = r.last && r.now - r.last.at < 120000, freshP = r.pt && r.now - r.pt < 120000, b0 = ptBal(VIEW);
      var g0 = GEN;
      return getView(ME.code, ME.pin).then(function (v) {
        if (!v || v.error || g0 !== GEN || LOADING) return;
        phNews(VIEW && VIEW.ph, v.ph); setView(v); saveView(); render();
        var gain = ptBal(v) - b0, pt = gain > 0 && (fresh || freshP) ? { gain: gain, label: ptNewest(v) } : null;
        var after = scoreMap(v), ch = [];
        if (fresh) Object.keys(after).forEach(function (id) { var o = before[id], n = after[id]; if (!o || o.r.score !== n.r.score || o.r.st !== n.r.st) ch.push(n); });
        if (ch.length || pt) scanOk(ch, pt);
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
