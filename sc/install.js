/* BJ1 Smart Classroom — ติดตั้งแอป (ใช้ร่วมกันทุกระบบ)
   วิธีใช้: <script src="../sc/install.js?v=..." data-app="smartlearn"></script>  โหลดก่อนสคริปต์หลักของหน้า
   ปุ่ม: ใส่ data-bj1-install ที่ปุ่มใดก็ได้ · เปิดจากลิงก์ที่มี ?install=1 จะขึ้นหน้าต่างติดตั้งให้เอง
   Android/คอม (Chrome, Edge) = กดปุ่มแล้วติดตั้งได้เลย · iPhone/iPad และเบราว์เซอร์อื่น = บอกวิธีทีละขั้น · เปิดใน LINE/Facebook = พาออกไปเบราว์เซอร์ก่อน */
(function () {
  'use strict';
  var BASE = 'https://aofnattakit.github.io';
  var APPS = {
    smartapps: { name: 'KruAof SmartApps', sub: 'หน้าทางลัดของครู รวมทุกระบบ', path: '/kru/', icon: '/kru/icon-192.png' },
    smartscore: { name: 'BJ1 Smart Score', sub: 'ตรวจงาน สแกน เก็บคะแนน (ครู)', path: '/smartscore/', icon: '/smartscore/icons/icon-192.png' },
    smartlearn: { name: 'BJ1 Smart Learn', sub: 'แอปนักเรียน คะแนน งานค้าง ข้อสอบ', path: '/go/', icon: '/go/icon-192.png?v=2' }
  };
  var me = document.currentScript, KEY = (me && me.getAttribute('data-app')) || 'smartapps', APP = APPS[KEY];
  var ua = navigator.userAgent || '', evt = null, done = false;
  var root = location.origin === BASE ? BASE : (me ? new URL('..', me.src).href.replace(/\/$/, '') : '');
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function standalone() { return !!navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches || (matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement && !document.webkitFullscreenElement); }
  function platform() {
    if (/\bLine\//i.test(ua)) return 'line';
    if (/FBAN|FBAV|Instagram|MicroMessenger|TikTok|musical_ly/i.test(ua)) return 'inapp';
    if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }
  var P = platform();
  function url(k, q) { return root + APPS[k].path + (q || ''); }

  var CSS = '#bj1in{position:fixed;inset:0;z-index:1900;background:rgba(5,15,25,.55);display:flex;align-items:flex-end;justify-content:center;font-family:"IBM Plex Sans Thai",system-ui,sans-serif;font-size:15px;line-height:1.55}' +
    '#bj1in[hidden]{display:none}#bj1in *{box-sizing:border-box}' +
    '#bj1in .bx{width:100%;max-width:480px;max-height:92vh;max-height:92dvh;overflow:auto;background:#fffdf7;color:#1c2a22;border-radius:24px 24px 0 0;padding:18px 18px calc(20px + env(safe-area-inset-bottom,0px))}' +
    '@media (min-width:640px){#bj1in{align-items:center;padding:16px}#bj1in .bx{border-radius:24px}}' +
    '#bj1in .hd{display:flex;align-items:center;gap:12px;margin-bottom:12px}#bj1in .hd img{width:56px;height:56px;border-radius:14px;flex:none}' +
    '#bj1in .hd div{flex:1;min-width:0}#bj1in .hd b{display:block;font-family:Kanit,sans-serif;font-size:21px;line-height:1.2;color:#0f3b2a}#bj1in .hd small{color:#5d695f;font-size:13.5px}' +
    '#bj1in .x{width:44px;height:44px;border-radius:50%;border:0;background:#efe8d6;color:#1c2a22;font-size:17px;cursor:pointer;flex:none}' +
    '#bj1in .go{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;border:0;border-radius:14px;background:#0f3b2a;color:#fff;font:600 17px "IBM Plex Sans Thai",sans-serif;cursor:pointer;text-decoration:none;text-align:center;padding:10px 14px}' +
    '#bj1in ol{margin:4px 0 12px;padding:0;list-style:none;counter-reset:n}#bj1in li{counter-increment:n;position:relative;padding:8px 0 8px 42px;min-height:44px}' +
    '#bj1in li::before{content:counter(n);position:absolute;left:0;top:6px;width:30px;height:30px;border-radius:50%;background:#f2b21b;color:#0f3b2a;font:700 15px/30px Kanit,sans-serif;text-align:center}' +
    '#bj1in p{margin:0 0 12px}#bj1in .nt{background:#efe8d6;border-radius:12px;padding:10px 12px;font-size:14px;margin:12px 0 0}' +
    '#bj1in .ic{display:inline-grid;place-items:center;width:26px;height:26px;vertical-align:-7px;border:1.5px solid #cfc4a6;border-radius:7px;background:#fff}#bj1in .ic svg{width:16px;height:16px;fill:none;stroke:#1668c7;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '#bj1in .ap{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #e4dbc6}#bj1in .ap:first-of-type{border-top:0}#bj1in .ap img{width:46px;height:46px;border-radius:12px;flex:none}' +
    '#bj1in .ap div{flex:1;min-width:0}#bj1in .ap b{display:block;line-height:1.3}#bj1in .ap small{color:#5d695f;font-size:13px;display:block;line-height:1.4}' +
    '#bj1in .ap a,#bj1in .ap button{flex:none;display:inline-flex;align-items:center;min-height:44px;border:0;border-radius:99px;background:#0f3b2a;color:#fff;font:600 14px "IBM Plex Sans Thai",sans-serif;padding:0 16px;text-decoration:none;cursor:pointer}' +
    '#bj1in .ap .ok{color:#0c7a69;font-weight:600;font-size:14px;flex:none}' +
    '#bj1in .ghost{width:100%;min-height:48px;margin-top:10px;border:1.5px solid #cfc4a6;background:none;border-radius:14px;font:600 15px "IBM Plex Sans Thai",sans-serif;color:#0f3b2a;cursor:pointer}' +
    '#bj1in :focus-visible{outline:3px solid #f2b21b;outline-offset:2px}';
  var st = document.createElement('style'); st.textContent = CSS; (document.head || document.documentElement).appendChild(st);
  var SHARE = '<span class="ic"><svg viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg></span>';

  function steps() {
    if (P === 'line') return '<p>ตอนนี้เปิดอยู่ในแอป LINE ซึ่งติดตั้งแอปไม่ได้ ต้องเปิดด้วยเบราว์เซอร์ของเครื่องก่อน</p><a class="go" href="' + esc(url(KEY, '?install=1&openExternalBrowser=1')) + '">เปิดในเบราว์เซอร์ของเครื่อง</a>';
    if (P === 'inapp') return '<p>ตอนนี้เปิดอยู่ในแอปอื่น ซึ่งติดตั้งแอปไม่ได้</p><ol><li>กดปุ่ม <b>⋯</b> หรือ <b>⋮</b> มุมจอ</li><li>เลือก <b>เปิดในเบราว์เซอร์</b> (Chrome หรือ Safari)</li><li>กด <b>ติดตั้งแอป</b> อีกครั้ง</li></ol>';
    if (P === 'ios') return '<ol><li>กดปุ่มแชร์ ' + SHARE + ' (Safari บางรุ่นต้องกด <b>⋯</b> ก่อน)</li><li>เลื่อนลง แล้วเลือก <b>เพิ่มไปยังหน้าจอโฮม</b></li><li>กด <b>เพิ่ม</b> มุมขวาบน</li></ol><p class="nt">เปิดจากไอคอนครั้งแรก อาจต้องเข้าสู่ระบบใหม่ 1 ครั้ง</p>';
    if (P === 'android') return '<ol><li>กดปุ่มเมนู <b>⋮</b> หรือ <b>☰</b> ของเบราว์เซอร์</li><li>เลือก <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b></li><li>กด <b>ติดตั้ง</b></li></ol><p class="nt">ถ้าไม่เจอเมนูนี้ ให้เปิดลิงก์ด้วย Chrome</p>';
    return '<ol><li>เปิดหน้านี้ด้วย <b>Chrome</b> หรือ <b>Edge</b></li><li>กดไอคอนติดตั้งท้ายช่องที่อยู่เว็บ หรือเมนู <b>⋮</b></li><li>เลือก <b>ติดตั้ง</b> แล้วเปิดจากหน้าจอคอมได้เลย</li></ol>';
  }
  function box() {
    var el = document.getElementById('bj1in');
    if (!el) {
      el = document.createElement('div'); el.id = 'bj1in'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'ติดตั้งแอป');
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { var t = e.target; if (t === el || t.closest('.x')) close(); else if (t.closest('[data-in]')) install(); else if (t.closest('[data-one]')) one(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    }
    return el;
  }
  var view = '';
  function head(t, s, ic) { return '<div class="hd">' + (ic ? '<img src="' + esc(root + ic) + '" alt="">' : '') + '<div><b>' + esc(t) + '</b><small>' + esc(s) + '</small></div><button type="button" class="x" aria-label="ปิด">✕</button></div>'; }
  function show(html, v) { var el = box(); view = v; el.innerHTML = '<div class="bx">' + html + '</div>'; el.hidden = false; var f = el.querySelector('.go') || el.querySelector('.x'); if (f) f.focus({ preventScroll: true }); }
  /* หน้าต่างของแอปนี้ */
  function one() {
    var body = done || standalone() ? '<p><b>ติดตั้งแล้ว</b> เปิดจากไอคอน ' + esc(APP.name) + ' ได้เลย</p>'
      : evt ? '<p>เปิดจากไอคอนบนหน้าจอได้ทันที ไม่ต้องหาลิงก์อีก</p><button type="button" class="go" data-in>ติดตั้งเลย</button>' : steps();
    show(head(APP.name, 'ติดตั้งแอปลงเครื่อง', APP.icon) + body, 'one');
  }
  /* ศูนย์ติดตั้ง: เลือกได้ทุกแอป (ใช้ในหน้าทางลัดของครู) */
  function all() {
    show(head('ติดตั้งแอป', 'เลือกแอปที่อยากมีไอคอนบนเครื่องนี้') + Object.keys(APPS).map(function (k) {
      var a = APPS[k], mine = k === KEY;
      return '<div class="ap"><img src="' + esc(root + a.icon) + '" alt=""><div><b>' + esc(a.name) + '</b><small>' + esc(a.sub) + '</small></div>' +
        (mine ? (done || standalone() ? '<span class="ok">✓ ติดตั้งแล้ว</span>' : '<button type="button" ' + (evt ? 'data-in' : 'data-one') + '>ติดตั้ง</button>') : '<a href="' + esc(url(k, '?install=1')) + '" target="_blank" rel="noopener">เปิดไปติดตั้ง</a>') + '</div>';
    }).join('') + '<p class="nt">ให้นักเรียนติดตั้ง Smart Learn: ส่งลิงก์นี้ใน LINE ห้อง</p><button type="button" class="ghost" id="bj1inCp">คัดลอกข้อความชวนนักเรียนติดตั้ง</button>', 'all');
    document.getElementById('bj1inCp').onclick = function () {
      var b = this, m = '📲 ติดตั้งแอป BJ1 Smart Learn ไว้ดูคะแนน งานค้าง และเข้าสอบ\n1. กดลิงก์นี้ ' + BASE + '/go/?install=1&openExternalBrowser=1\n2. ทำตามที่หน้าจอบอก\n3. เข้าสู่ระบบด้วยเลขประจำตัว + PIN บนบัตร';
      copy(m).then(function (ok) { b.textContent = ok ? 'คัดลอกแล้ว ✓ ไปวางใน LINE ได้เลย' : 'คัดลอกไม่ได้ ลองอีกครั้ง'; setTimeout(function () { b.textContent = 'คัดลอกข้อความชวนนักเรียนติดตั้ง'; }, 2500); });
    };
  }
  function copy(m) {
    function old() { var t = document.createElement('textarea'), ok = false; t.value = m; document.body.appendChild(t); t.select(); try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); return ok; }
    try { return navigator.clipboard.writeText(m).then(function () { return true; }, old); } catch (e) { return Promise.resolve(old()); }
  }
  function close() { var el = document.getElementById('bj1in'); if (el) el.hidden = true; view = ''; }
  function install() {
    if (!evt) return one();
    var e = evt; evt = null; e.prompt();
    Promise.resolve(e.userChoice).then(function (r) { if (r && r.outcome === 'accepted') { done = true; } repaint(); }, repaint);
  }
  function repaint() { if (view === 'one') one(); else if (view === 'all') all(); paint(); }
  /* ปุ่มที่ใส่ data-bj1-install="one" จะซ่อนเองเมื่อเปิดจากแอปที่ติดตั้งแล้ว */
  function paint() { var hide = done || standalone(); document.querySelectorAll('[data-bj1-install]').forEach(function (b) { if (b.getAttribute('data-bj1-install') !== 'all') b.hidden = hide; }); }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); evt = e; repaint(); });
  addEventListener('appinstalled', function () { done = true; evt = null; repaint(); });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-bj1-install]'); if (!b) return; e.preventDefault(); if (b.getAttribute('data-bj1-install') === 'all') all(); else one(); });
  window.BJ1Install = { open: one, all: all, installed: function () { return done || standalone(); }, paint: paint, platform: P };
  function start() {
    paint();
    new MutationObserver(function (L) { if (L.some(function (m) { return m.addedNodes.length; })) paint(); }).observe(document.body, { childList: true, subtree: true });
    if (/[?&]install=1(?:&|$)/.test(location.search)) {
      try { var u = new URL(location.href); u.searchParams.delete('install'); u.searchParams.delete('openExternalBrowser'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) {}
      if (!standalone()) one();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
