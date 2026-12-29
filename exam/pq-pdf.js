/* ProofQuiz · เพิ่มชุดข้อสอบแบบภาพจาก PDF (หน้าครู)
   อ่าน PDF ในเครื่องครู → หากรอบแต่ละข้ออัตโนมัติ → ครูปรับกรอบ → ใส่เฉลย/ระดับ → ตัดเป็นภาพทีละข้อ → อัปโหลดเข้าที่เก็บส่วนตัว → บันทึกชุด
   ใช้ซ้ำสำหรับ "เฉลยแบบละเอียด" (PDF อีกไฟล์ เทียบตามเลขข้อ) */
(function () {
  'use strict';
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  var BASE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
  var RENDER_W = 1700, OUT_W = 1400, LEVEL_TH = { 1: 'ง่าย', 2: 'ปานกลาง', 3: 'ยาก' }, LABELS = { num: ['1', '2', '3', '4', '5'], thai: ['ก', 'ข', 'ค', 'ง', 'จ'] };

  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('โหลดตัวอ่าน PDF ไม่ได้ ตรวจสัญญาณอินเทอร์เน็ต')); }; document.head.appendChild(s); }); }
  var libP = null;
  function lib() {
    if (!libP) libP = Promise.all([window.pdfjsLib ? 0 : loadScript(PDFJS + 'pdf.min.js'), window.PQDetect ? 0 : loadScript(BASE + 'pq-detect.js?v=1')]).then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
      return window.pdfjsLib;
    }, function (e) { libP = null; throw e; });
    return libP;
  }
  function toBlob(c, type, q) { return new Promise(function (ok) { c.toBlob(ok, type, q); }); }
  function b64(blob) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = no; r.readAsDataURL(blob); }); }
  function bitmap(blob) { return window.createImageBitmap ? createImageBitmap(blob) : new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = URL.createObjectURL(blob); }); }

  /* ---------- อ่าน PDF ---------- */
  function readPdf(file, onp) {
    return lib().then(function (pdfjs) { return file.arrayBuffer().then(function (buf) { return pdfjs.getDocument({ data: buf }).promise; }); }).then(function (pdf) {
      var pages = [], i = 0;
      function next() {
        if (++i > pdf.numPages) return pages;
        onp(i, pdf.numPages);
        return pdf.getPage(i).then(function (page) {
          var v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: RENDER_W / v1.width });
          var c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          return page.render({ canvasContext: x, viewport: vp }).promise.then(function () {
            /* ย่อเป็นกว้าง 500 แบบเฉลี่ยพื้นที่ (ให้ผลเหมือนกันทุกเบราว์เซอร์) */
            var W0 = c.width, H0 = c.height, sw = 500, sh = Math.round(H0 * sw / W0), d = x.getImageData(0, 0, W0, H0).data, acc = new Float32Array(sw * sh), cnt = new Uint16Array(sw * sh), g = new Uint8Array(sw * sh);
            for (var yy = 0; yy < H0; yy++) { var ry = Math.min(sh - 1, (yy * sh / H0) | 0) * sw; for (var xx = 0; xx < W0; xx++) { var k = (yy * W0 + xx) * 4, t = ry + Math.min(sw - 1, (xx * sw / W0) | 0); acc[t] += d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; cnt[t]++; } }
            for (var q = 0; q < g.length; q++) g[q] = cnt[q] ? acc[q] / cnt[q] : 255;
            d = null;
            var det = window.PQDetect.detect(g, sw, sh);
            return toBlob(c, 'image/jpeg', 0.9).then(function (blob) {
              pages.push({ n: i, w: c.width, h: c.height, blob: blob, url: URL.createObjectURL(blob), tops: det.tops, end: det.end, left: det.left, right: det.right });
              c.width = c.height = 0; page.cleanup();
              return next();
            });
          });
        });
      }
      return next();
    });
  }

  /* ---------- ตัดภาพทีละข้อ ---------- */
  function cropAll(pages, opt, onp) {
    var list = [];
    pages.forEach(function (p) { p.tops.forEach(function (t, k) { list.push({ p: p, t: t, b: k + 1 < p.tops.length ? p.tops[k + 1].y : p.end }); }); });
    var out = [], i = 0;
    function next() {
      if (i >= list.length) return Promise.resolve(out);
      var it = list[i++]; onp(i, list.length);
      return (it.p.bmp ? Promise.resolve(it.p.bmp) : bitmap(it.p.blob).then(function (b) { return (it.p.bmp = b); })).then(function (bmp) {
        var W = it.p.w, H = it.p.h, x0 = Math.round(it.p.left * W), x1 = Math.round(it.p.right * W), y0 = Math.max(0, Math.round(it.t.y * H - H * 0.004)), y1 = Math.min(H, Math.round(it.b * H - H * 0.002));
        var cw = Math.max(10, x1 - x0), ch = Math.max(10, y1 - y0), c = document.createElement('canvas'); c.width = cw; c.height = ch;
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch); x.drawImage(bmp, x0, y0, cw, ch, 0, 0, cw, ch);
        if (opt.hideNum && it.t.num) { var n = it.t.num, pad = W * 0.004; x.fillRect(n.x0 * W - pad - x0, n.y0 * H - pad - y0, (n.x1 - n.x0) * W + pad * 2, (n.y1 - n.y0) * H + pad * 2); }
        /* ตัดขอบขาวล่าง/บน */
        var d = x.getImageData(0, 0, cw, ch).data, rowInk = function (y) { var n = 0; for (var xx = 0; xx < cw; xx++) { if (d[(y * cw + xx) * 4] < 160 && ++n >= 4) return true; } return false; };
        var top = 0, bot = ch - 1; while (top < ch - 1 && !rowInk(top)) top++; while (bot > top && !rowInk(bot)) bot--;
        /* เศษหัวข้อถัดไป (ตัวอักษรในรูปที่อยู่สูงกว่าเลขข้อ) ติดมาที่ขอบล่าง: ตัดที่ช่องว่างสุดท้ายถ้าเศษนั้นเตี้ย */
        var run = 0, need = Math.max(6, Math.round(H * 0.006));
        for (var yy = bot; yy > top && yy > bot - ch * 0.15; yy--) { if (rowInk(yy)) run = 0; else if (++run >= need) { var cut = yy + run - 1; if (bot - cut < ch * 0.12) { bot = yy; while (bot > top && !rowInk(bot)) bot--; } break; } }
        top = Math.max(0, top - 12); bot = Math.min(ch - 1, bot + 12);
        var sc = Math.min(1, OUT_W / cw), o = document.createElement('canvas'); o.width = Math.round(cw * sc); o.height = Math.round((bot - top + 1) * sc);
        var ox = o.getContext('2d'); ox.fillStyle = '#fff'; ox.fillRect(0, 0, o.width, o.height); ox.imageSmoothingQuality = 'high'; ox.drawImage(c, 0, top, cw, bot - top + 1, 0, 0, o.width, o.height);
        return toBlob(o, 'image/jpeg', 0.82).then(function (blob) { out.push({ blob: blob, url: URL.createObjectURL(blob), page: it.p.n }); c.width = o.width = 0; return next(); });
      });
    }
    return next();
  }

  /* ---------- เฉลย: "3 2 1 4 …" หรือ "1. 3  2. 2 …" หรือ ก ข ค ง ---------- */
  function parseKey(txt, startNo) {
    txt = String(txt || '').replace(/[๐-๙]/g, function (d) { return '๐๑๒๓๔๕๖๗๘๙'.indexOf(d); });
    var val = function (c) { var k = 'กขคงจ'.indexOf(c); return k >= 0 ? k : +c - 1; }, map = {}, m, re = /(\d{1,3})\s*[.)\-:=]\s*([1-5กขคงจ])(?![\d.])/g, n = 0;
    while ((m = re.exec(txt))) { map[+m[1]] = val(m[2]); n++; }
    if (n >= 3) return map;
    map = {}; (txt.match(/[1-5กขคงจ]/g) || []).forEach(function (c, i) { map[startNo + i] = val(c); });
    return map;
  }
  function parseRanges(txt, max) {
    var out = [], seen = {};
    String(txt || '').replace(/[๐-๙]/g, function (d) { return '๐๑๒๓๔๕๖๗๘๙'.indexOf(d); }).split(/[,\s]+/).forEach(function (part) {
      var m = part.match(/^(\d+)\s*[-–]\s*(\d+)$/), a, b;
      if (m) { a = +m[1]; b = +m[2]; } else if (/^\d+$/.test(part)) a = b = +part; else return;
      if (a > b) { var t = a; a = b; b = t; }
      for (var i = a; i <= b && i <= (max || 999); i++) if (i > 0 && !seen[i]) { seen[i] = 1; out.push(i); }
    });
    return out;
  }

  /* ---------- หน้าจอ ---------- */
  var CSS = '.pqx{position:fixed;inset:0;z-index:80;background:var(--bg,#f6f3ea);display:flex;flex-direction:column;color:var(--ink,#222)}' +
    '.pqx-h{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--line,#ddd);background:var(--paper,#fff)}.pqx-h h2{margin:0;font-size:18px;flex:1}' +
    '.pqx-steps{display:flex;gap:6px;font-size:13px}.pqx-steps span{padding:3px 9px;border-radius:99px;background:var(--line,#e5e5e5);opacity:.6}.pqx-steps span.on{opacity:1;background:var(--accent,#0a7);color:#fff}' +
    '.pqx-b{flex:1;overflow:auto;padding:14px;-webkit-overflow-scrolling:touch}.pqx-in{max-width:980px;margin:0 auto}' +
    '.pqx-f{display:flex;gap:8px;justify-content:flex-end;align-items:center;padding:10px 14px;border-top:1px solid var(--line,#ddd);background:var(--paper,#fff)}.pqx-f .grow{flex:1;font-size:14px}' +
    '.pqx-pg{margin:0 0 18px}.pqx-pgh{display:flex;align-items:center;gap:8px;margin:0 0 6px;font-weight:600}.pqx-pgh .note{font-weight:400}' +
    '.pqx-v{position:relative;background:#fff;border:1px solid var(--line,#ddd);border-radius:8px;overflow:hidden;touch-action:pan-y}.pqx-v img{display:block;width:100%;pointer-events:none;-webkit-user-select:none;user-select:none}' +
    '.pqx-v.adding{cursor:crosshair;outline:3px dashed var(--accent,#0a7)}' +
    '.pqx-box{position:absolute;border:2px solid var(--accent,#0a7);background:rgba(0,160,120,.05);border-radius:4px;pointer-events:none}.pqx-box:nth-child(even){border-color:#e08a00;background:rgba(224,138,0,.05)}' +
    '.pqx-tag{position:absolute;left:-2px;top:-2px;display:flex;align-items:center;gap:2px;pointer-events:auto;background:var(--accent,#0a7);color:#fff;font:600 13px/1 sans-serif;border-radius:4px 0 6px 0}.pqx-box:nth-child(even) .pqx-tag{background:#e08a00}' +
    '.pqx-tag b{padding:5px 7px}.pqx-tag button{border:0;background:rgba(0,0,0,.18);color:#fff;font-size:14px;width:26px;height:24px;border-radius:0 0 6px 0;cursor:pointer}' +
    '.pqx-hdl{position:absolute;left:0;right:0;height:22px;margin-top:-11px;pointer-events:auto;cursor:ns-resize;touch-action:none}.pqx-hdl::after{content:"";position:absolute;left:32%;top:7px;width:48px;height:8px;margin-left:-24px;border-radius:9px;background:var(--accent,#0a7);box-shadow:0 0 0 2px #fff}' +
    '.pqx-hdl.end::after{background:#555}' +
    '.pqx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.pqx-card{background:var(--paper,#fff);border:1px solid var(--line,#ddd);border-radius:10px;padding:8px}.pqx-card.miss{border-color:#d33;box-shadow:0 0 0 2px rgba(220,50,50,.2)}' +
    '.pqx-card img{display:block;width:100%;max-height:220px;object-fit:contain;object-position:left top;background:#fff;border-radius:6px;cursor:zoom-in}.pqx-card .r{display:flex;align-items:center;gap:6px;margin-top:6px;flex-wrap:wrap}' +
    '.pqx-ch{display:inline-flex;gap:4px}.pqx-ch button{min-width:34px;height:32px;border-radius:8px;border:1.5px solid var(--line,#ccc);background:var(--paper,#fff);font-weight:700;cursor:pointer}.pqx-ch button.on{background:var(--accent,#0a7);border-color:var(--accent,#0a7);color:#fff}' +
    '.pqx-lv button.on{background:#555;border-color:#555}.pqx-zoom{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:14px}.pqx-zoom img{max-width:100%;max-height:100%;background:#fff;border-radius:8px}' +
    '.pqx-bulk{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 14px}.pqx-bulk input{width:150px}.pqx-prog{height:8px;border-radius:9px;background:var(--line,#ddd);overflow:hidden;margin:10px 0}.pqx-prog i{display:block;height:100%;background:var(--accent,#0a7);width:0;transition:width .2s}' +
    '.pqx textarea{width:100%;min-height:90px}.pqx .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.pqx .two{grid-template-columns:1fr}.pqx-steps{display:none}}';

  function open(o) {
    /* o: { mode:'set'|'sol', call, pass, set (สำหรับ sol), grades:['ม.1',…], onDone } */
    if (!document.getElementById('pqx-css')) { var st = document.createElement('style'); st.id = 'pqx-css'; st.textContent = CSS; document.head.appendChild(st); }
    var sol = o.mode === 'sol', S = { step: 1, pages: [], crops: [], start: 1, labels: 'num', nch: 4, ans: {}, lvl: {}, hideNum: true, practice: false, adding: -1 };
    var root = document.createElement('div'); root.className = 'pqx'; root.setAttribute('role', 'dialog');
    document.body.appendChild(root); document.body.style.overflow = 'hidden';
    var steps = sol ? ['ไฟล์เฉลย', 'ตรวจกรอบ', 'จับคู่เลขข้อ', 'บันทึก'] : ['ไฟล์ข้อสอบ', 'ตรวจกรอบ', 'เฉลยและระดับ', 'บันทึก'];
    root.innerHTML = '<div class="pqx-h"><h2>' + (sol ? 'เพิ่มเฉลยแบบละเอียด · ' + h(o.set.chapter) : 'เพิ่มชุดข้อสอบจาก PDF') + '</h2><div class="pqx-steps">' + steps.map(function (s, i) { return '<span data-s="' + (i + 1) + '">' + (i + 1) + '. ' + s + '</span>'; }).join('') + '</div><button class="btn small soft" id="pqx-x">ปิด</button></div>' +
      '<div class="pqx-b"><div class="pqx-in" id="pqx-body"></div></div><div class="pqx-f"><span class="grow note" id="pqx-msg"></span><button class="btn soft" id="pqx-back">ย้อนกลับ</button><button class="btn" id="pqx-next">ถัดไป</button></div>';
    var $ = function (s) { return root.querySelector(s); }, body = $('#pqx-body'), msg = $('#pqx-msg'), btnN = $('#pqx-next'), btnB = $('#pqx-back');
    function close() { S.pages.forEach(function (p) { URL.revokeObjectURL(p.url); }); S.crops.forEach(function (c) { URL.revokeObjectURL(c.url); }); root.remove(); document.body.style.overflow = ''; }
    $('#pqx-x').onclick = function () { if (S.busy) return; if (S.pages.length && !confirm('ปิดหน้านี้? งานที่ทำไว้จะหายไป')) return; close(); };
    function stepUI() { Array.prototype.forEach.call(root.querySelectorAll('.pqx-steps span'), function (s) { s.className = +s.dataset.s === S.step ? 'on' : ''; }); btnB.hidden = S.step === 1 || S.step === 4; body.parentNode.scrollTop = 0; }
    function zoom(src) { var z = document.createElement('div'); z.className = 'pqx-zoom'; z.innerHTML = '<img src="' + src + '" alt="">'; z.onclick = function () { z.remove(); }; root.appendChild(z); }

    /* 1) ไฟล์ */
    function step1() {
      S.step = 1; stepUI();
      body.innerHTML = (sol ? '<p class="note">เลือกไฟล์ PDF เฉลยแบบละเอียดของชุด "' + h(o.set.chapter) + '" (คลัง ' + o.set.items.length + ' ข้อ) ระบบจะตัดเป็นภาพทีละข้อแล้วจับคู่กับเลขข้อในคลัง นักเรียนจะเห็นหลังส่งข้อสอบตามการตั้งค่า "แสดงเฉลยหลังส่ง"</p>' +
        '<div class="field"><label for="x-start">เฉลยในไฟล์นี้เริ่มที่ข้อ</label><input id="x-start" type="number" min="1" value="' + S.start + '"></div>'
        : '<p class="note">PDF ที่สแกนหรือพิมพ์มา 1 ข้อเริ่มด้วยเลขข้อชิดซ้าย (เช่น "12.") ตัวเลือกอยู่ในภาพ นักเรียนกดตอบเป็นปุ่ม ระบบสลับลำดับข้อให้แต่ละคน (สลับตัวเลือกไม่ได้เพราะอยู่ในภาพ)</p>' +
        '<div class="two"><div class="field"><label for="x-grade">ชั้น</label><select id="x-grade">' + o.grades.map(function (g) { return '<option' + (g === S.grade ? ' selected' : '') + '>' + h(g) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="x-ch">บท / เรื่อง</label><input id="x-ch" value="' + h(S.chapter || '') + '" placeholder="เช่น วงกลม"></div></div>' +
        '<div class="field"><label for="x-title">ชื่อชุด</label><input id="x-title" value="' + h(S.title || '') + '" placeholder="เช่น แบบทดสอบวงกลม (คลังข้อสอบ)"></div>' +
        '<div class="two"><div class="field"><label for="x-lab">ปุ่มตัวเลือก</label><select id="x-lab"><option value="num"' + (S.labels === 'num' ? ' selected' : '') + '>1 2 3 4</option><option value="thai"' + (S.labels === 'thai' ? ' selected' : '') + '>ก ข ค ง</option></select></div>' +
        '<div class="field"><label for="x-n">จำนวนตัวเลือกต่อข้อ</label><select id="x-n">' + [2, 3, 4, 5].map(function (n) { return '<option' + (n === S.nch ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="two"><div class="field"><label for="x-start">เลขข้อแรกในไฟล์</label><input id="x-start" type="number" min="1" value="' + S.start + '"></div>' +
        '<div class="field"><span class="flabel">&nbsp;</span><label class="toggle"><input type="checkbox" id="x-hide"' + (S.hideNum ? ' checked' : '') + '> ลบเลขข้อเดิมออกจากภาพ</label></div></div>') +
        '<div class="field"><label for="x-file">ไฟล์ PDF</label><input id="x-file" type="file" accept="application/pdf,.pdf"></div><div class="pqx-prog" id="x-prog" hidden><i></i></div>';
      msg.textContent = S.pages.length ? 'อ่านไฟล์ไว้แล้ว ' + S.pages.length + ' หน้า · เลือกไฟล์ใหม่ถ้าต้องการเปลี่ยน' : '';
      btnN.textContent = S.pages.length ? 'ถัดไป' : 'อ่านไฟล์'; btnN.disabled = false;
      btnN.onclick = function () {
        if (!sol) {
          S.grade = $('#x-grade').value; S.chapter = $('#x-ch').value.trim(); S.title = $('#x-title').value.trim(); S.labels = $('#x-lab').value; S.nch = +$('#x-n').value; S.hideNum = $('#x-hide').checked;
          if (!S.chapter) { msg.textContent = 'ใส่ชื่อบท/เรื่องก่อน'; return; }
        } else S.hideNum = true;
        S.start = Math.max(1, +$('#x-start').value || 1);
        var f = $('#x-file').files[0];
        if (!f) { if (S.pages.length) return step2(); msg.textContent = 'เลือกไฟล์ PDF ก่อน'; return; }
        S.busy = true; btnN.disabled = true; var pr = $('#x-prog'); pr.hidden = false;
        readPdf(f, function (i, n) { msg.textContent = 'กำลังอ่านหน้า ' + i + '/' + n + ' และหาเลขข้อ…'; pr.firstChild.style.width = Math.round(i / n * 100) + '%'; }).then(function (pages) {
          S.pages.forEach(function (p) { URL.revokeObjectURL(p.url); }); S.pages = pages; S.busy = false; step2();
        }, function (e) { S.busy = false; btnN.disabled = false; msg.textContent = (e && e.message) || 'อ่านไฟล์ไม่ได้'; });
      };
    }

    /* 2) ตรวจกรอบ */
    function total() { return S.pages.reduce(function (a, p) { return a + p.tops.length; }, 0); }
    function step2() {
      S.step = 2; stepUI(); S.adding = -1;
      var expect = sol ? o.set.items.length - S.start + 1 : 0;
      body.innerHTML = '<p class="note">แต่ละกรอบคือ 1 ข้อ · <b>ลากแถบ</b>ที่ขอบบนเพื่อเลื่อนจุดเริ่มข้อ แถบสีเทาคือท้ายหน้า · กด <b>×</b> ลบกรอบที่ไม่ใช่ข้อสอบ · กด "+ เพิ่มข้อ" แล้วแตะบนภาพตรงจุดเริ่มข้อที่ขาด</p>' +
        S.pages.map(function (p, pi) { return '<div class="pqx-pg" data-pi="' + pi + '"><div class="pqx-pgh">หน้า ' + p.n + ' <span class="note" data-cnt></span><span style="flex:1"></span><button class="btn small soft" data-add>+ เพิ่มข้อ</button></div><div class="pqx-v"><img src="' + p.url + '" alt="หน้า ' + p.n + '"><div class="pqx-ov"></div></div></div>'; }).join('');
      Array.prototype.forEach.call(body.querySelectorAll('.pqx-pg'), function (el) {
        var pi = +el.dataset.pi, v = el.querySelector('.pqx-v');
        el.querySelector('[data-add]').onclick = function (e) { S.adding = S.adding === pi ? -1 : pi; draw(); };
        v.addEventListener('click', function (e) {
          if (S.adding !== pi || e.target.closest('.pqx-tag,.pqx-hdl')) return;
          var r = v.getBoundingClientRect(), y = (e.clientY - r.top) / r.height, p = S.pages[pi];
          if (y >= p.end - 0.01) p.end = Math.min(1, y + 0.15);
          p.tops.push({ y: y }); p.tops.sort(function (a, b) { return a.y - b.y; }); S.adding = -1; draw();
        });
      });
      function draw() {
        var no = S.start;
        S.pages.forEach(function (p, pi) {
          var el = body.querySelector('.pqx-pg[data-pi="' + pi + '"]'), ov = el.querySelector('.pqx-ov'), v = el.querySelector('.pqx-v'), lw = (p.right - p.left) * 100;
          v.classList.toggle('adding', S.adding === pi); el.querySelector('[data-add]').textContent = S.adding === pi ? 'แตะบนภาพ… (ยกเลิก)' : '+ เพิ่มข้อ';
          el.querySelector('[data-cnt]').textContent = p.tops.length ? '· ข้อ ' + no + (p.tops.length > 1 ? '–' + (no + p.tops.length - 1) : '') : '· ไม่มีข้อ';
          ov.innerHTML = p.tops.map(function (t, k) {
            var b = k + 1 < p.tops.length ? p.tops[k + 1].y : p.end;
            return '<div class="pqx-box" style="left:' + p.left * 100 + '%;width:' + lw + '%;top:' + t.y * 100 + '%;height:' + Math.max(0.5, (b - t.y) * 100) + '%"><div class="pqx-tag"><b>ข้อ ' + (no + k) + '</b><button type="button" data-del="' + k + '" aria-label="ลบกรอบข้อ ' + (no + k) + '">×</button></div></div>';
          }).join('') + p.tops.map(function (t, k) { return '<div class="pqx-hdl" data-h="' + k + '" style="top:' + t.y * 100 + '%"></div>'; }).join('') + (p.tops.length ? '<div class="pqx-hdl end" data-h="end" style="top:' + p.end * 100 + '%"></div>' : '');
          no += p.tops.length;
          Array.prototype.forEach.call(ov.querySelectorAll('[data-del]'), function (b) { b.onclick = function (e) { e.stopPropagation(); p.tops.splice(+b.dataset.del, 1); draw(); }; });
          Array.prototype.forEach.call(ov.querySelectorAll('.pqx-hdl'), function (hd) {
            hd.onpointerdown = function (e) {
              e.preventDefault(); hd.setPointerCapture(e.pointerId);
              var r = v.getBoundingClientRect(), k = hd.dataset.h;
              hd.onpointermove = function (ev) {
                var y = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
                if (k === 'end') { var lo = p.tops.length ? p.tops[p.tops.length - 1].y + 0.01 : 0; p.end = Math.max(lo, y); hd.style.top = p.end * 100 + '%'; }
                else { k = +k; var mn = k ? p.tops[k - 1].y + 0.01 : 0, mx = k + 1 < p.tops.length ? p.tops[k + 1].y - 0.01 : p.end - 0.01; var t = p.tops[k]; t.y = Math.max(mn, Math.min(mx, y)); if (t.num && Math.abs(t.y - t.num.y0) > 0.01) t.num = null; hd.style.top = t.y * 100 + '%'; }
                var boxes = ov.querySelectorAll('.pqx-box');
                p.tops.forEach(function (t2, j) { var bb = j + 1 < p.tops.length ? p.tops[j + 1].y : p.end; boxes[j].style.top = t2.y * 100 + '%'; boxes[j].style.height = Math.max(0.5, (bb - t2.y) * 100) + '%'; });
              };
              hd.onpointerup = hd.onpointercancel = function () { hd.onpointermove = null; };
            };
          });
        });
        var n = total();
        msg.innerHTML = 'พบ <b>' + n + '</b> ข้อ (ข้อ ' + S.start + '–' + (S.start + n - 1) + ')' + (sol ? (n !== expect ? ' · <span style="color:#c33">คลังมี ' + o.set.items.length + ' ข้อ (คาดว่าไฟล์นี้มี ' + expect + ')</span>' : ' · ตรงกับคลัง') : '');
        btnN.disabled = !n;
      }
      draw();
      btnB.onclick = step1;
      btnN.textContent = 'ตัดเป็นภาพทีละข้อ'; btnN.disabled = !total();
      btnN.onclick = function () {
        S.busy = true; btnN.disabled = true;
        cropAll(S.pages, { hideNum: S.hideNum }, function (i, n) { msg.textContent = 'กำลังตัดภาพข้อที่ ' + i + '/' + n + '…'; }).then(function (crops) {
          S.crops.forEach(function (c) { URL.revokeObjectURL(c.url); }); S.crops = crops; S.busy = false; step3();
        }, function (e) { S.busy = false; btnN.disabled = false; msg.textContent = 'ตัดภาพไม่ได้: ' + ((e && e.message) || e); });
      };
    }

    /* 3) เฉลย/ระดับ (ชุดข้อสอบ) หรือ ตรวจการจับคู่ (เฉลยละเอียด) */
    function step3() {
      S.step = 3; stepUI();
      var labs = LABELS[S.labels], nos = S.crops.map(function (c, i) { return S.start + i; });
      nos.forEach(function (n) { if (!S.lvl[n]) S.lvl[n] = 2; });
      if (sol) {
        var has = {}; o.set.items.forEach(function (it) { has[it.no] = it; });
        body.innerHTML = '<p class="note">ตรวจว่าภาพเฉลยตรงกับเลขข้อในคลัง ข้อที่มีเฉลยละเอียดอยู่แล้วจะถูกแทนที่</p><div class="pqx-grid">' + S.crops.map(function (c, i) {
          var n = nos[i], ok = !!has[n];
          return '<div class="pqx-card' + (ok ? '' : ' miss') + '"><img src="' + c.url + '" alt="เฉลยข้อ ' + n + '"><div class="r"><b>เฉลยข้อ ' + n + '</b>' + (ok ? (has[n].sol ? '<span class="note">แทนที่ของเดิม</span>' : '') : '<span class="note" style="color:#c33">ไม่มีข้อนี้ในคลัง จะข้าม</span>') + '</div></div>';
        }).join('') + '</div>';
        Array.prototype.forEach.call(body.querySelectorAll('.pqx-card img'), function (im) { im.onclick = function () { zoom(im.src); }; });
        var okN = nos.filter(function (n) { return has[n]; }).length;
        msg.textContent = 'จับคู่ได้ ' + okN + '/' + nos.length + ' ภาพ';
        btnN.textContent = 'อัปโหลดและบันทึก'; btnN.disabled = !okN; btnB.onclick = step2;
        btnN.onclick = function () { step4(nos.filter(function (n) { return has[n]; })); };
        return;
      }
      body.innerHTML = '<div class="field"><label for="x-key">วางเฉลยทั้งชุด</label><textarea id="x-key" placeholder="เช่น 3 2 1 4 2 … หรือ 1. 3  2. 2  3. 1 … (ใช้ ก ข ค ง ได้)"></textarea></div>' +
        '<div class="pqx-bulk"><button class="btn small soft" id="x-kgo">ใส่เฉลย</button><span class="note" id="x-kmsg"></span></div>' +
        '<div class="pqx-bulk"><b>ตั้งระดับ</b> ข้อ <input id="x-rng" placeholder="เช่น 1-40 หรือ 5, 12, 18-25"> <select id="x-lv"><option value="1">ง่าย</option><option value="2" selected>ปานกลาง</option><option value="3">ยาก</option></select><button class="btn small soft" id="x-lgo">ใช้</button>' +
        '<label class="toggle" style="margin-left:auto"><input type="checkbox" id="x-prac"' + (S.practice ? ' checked' : '') + '> เปิดให้นักเรียนฝึกชุดนี้ (เห็นเฉลยทันที)</label></div>' +
        '<p class="note">ระดับมีผลต่อน้ำหนักคะแนนและเวลาขั้นต่ำที่ใช้ตรวจการตอบเร็วผิดปกติ (ง่าย 15 วิ · ปานกลาง 25 วิ · ยาก 40 วิ)</p><div class="pqx-grid" id="x-grid"></div>';
      var grid = $('#x-grid');
      function draw() {
        grid.innerHTML = S.crops.map(function (c, i) {
          var n = nos[i], a = S.ans[n];
          return '<div class="pqx-card' + (a == null ? ' miss' : '') + '" data-n="' + n + '"><img src="' + c.url + '" alt="ข้อ ' + n + '"><div class="r"><b>ข้อ ' + n + '</b><span class="pqx-ch">' + labs.slice(0, S.nch).map(function (l, k) { return '<button type="button" data-a="' + k + '" class="' + (a === k ? 'on' : '') + '">' + l + '</button>'; }).join('') + '</span></div>' +
            '<div class="r"><span class="pqx-ch pqx-lv">' + [1, 2, 3].map(function (lv) { return '<button type="button" data-l="' + lv + '" class="' + (S.lvl[n] === lv ? 'on' : '') + '">' + LEVEL_TH[lv] + '</button>'; }).join('') + '</span></div></div>';
        }).join('');
        Array.prototype.forEach.call(grid.querySelectorAll('.pqx-card'), function (cd) {
          var n = +cd.dataset.n;
          cd.querySelector('img').onclick = function () { zoom(this.src); };
          Array.prototype.forEach.call(cd.querySelectorAll('[data-a]'), function (b) { b.onclick = function () { S.ans[n] = +b.dataset.a; draw1(cd, n); }; });
          Array.prototype.forEach.call(cd.querySelectorAll('[data-l]'), function (b) { b.onclick = function () { S.lvl[n] = +b.dataset.l; draw1(cd, n); }; });
        });
        status();
      }
      function draw1(cd, n) {
        cd.classList.toggle('miss', S.ans[n] == null);
        Array.prototype.forEach.call(cd.querySelectorAll('[data-a]'), function (b) { b.className = +b.dataset.a === S.ans[n] ? 'on' : ''; });
        Array.prototype.forEach.call(cd.querySelectorAll('[data-l]'), function (b) { b.className = +b.dataset.l === S.lvl[n] ? 'on' : ''; });
        status();
      }
      function status() {
        var miss = nos.filter(function (n) { return S.ans[n] == null; }), c = [0, 0, 0, 0];
        nos.forEach(function (n) { c[S.lvl[n]]++; });
        msg.textContent = nos.length + ' ข้อ · ง่าย ' + c[1] + ' · ปานกลาง ' + c[2] + ' · ยาก ' + c[3] + (miss.length ? ' · ยังไม่มีเฉลย ' + miss.length + ' ข้อ (ข้อ ' + miss.slice(0, 6).join(', ') + (miss.length > 6 ? ' …' : '') + ')' : ' · เฉลยครบ');
        btnN.disabled = !!miss.length;
      }
      $('#x-kgo').onclick = function () {
        var m = parseKey($('#x-key').value, S.start), cnt = 0, bad = [];
        Object.keys(m).forEach(function (k) { k = +k; if (nos.indexOf(k) < 0) return; if (m[k] >= S.nch || m[k] < 0) { bad.push(k); return; } S.ans[k] = m[k]; cnt++; });
        var given = Object.keys(m).length;
        $('#x-kmsg').textContent = 'ใส่เฉลยแล้ว ' + cnt + ' ข้อ' + (given !== nos.length ? ' · ในข้อความมี ' + given + ' คำตอบ แต่ชุดนี้มี ' + nos.length + ' ข้อ ตรวจให้ตรงกันด้วย' : '') + (bad.length ? ' · ข้อ ' + bad.join(', ') + ' คำตอบเกินจำนวนตัวเลือก' : '');
        draw();
      };
      $('#x-lgo').onclick = function () { var lv = +$('#x-lv').value; parseRanges($('#x-rng').value).forEach(function (n) { if (nos.indexOf(n) >= 0) S.lvl[n] = lv; }); draw(); };
      $('#x-prac').onchange = function () { S.practice = this.checked; };
      draw();
      btnB.onclick = step2; btnN.textContent = 'อัปโหลดและบันทึกชุด';
      btnN.onclick = function () { step4(nos); };
    }

    /* 4) อัปโหลด + บันทึก */
    function step4(nos) {
      S.step = 4; stepUI(); S.busy = true; btnN.disabled = true; btnB.hidden = true;
      var setId = sol ? o.set.id : 'IMG-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
      var stamp = Date.now().toString(36);
      body.innerHTML = '<p>กำลังอัปโหลดภาพ ' + nos.length + ' ข้อ (เปิดหน้านี้ไว้จนเสร็จ)</p><div class="pqx-prog"><i id="x-bar"></i></div><p class="note" id="x-st"></p>';
      var done = 0, paths = {}, idx = 0, failed = null;
      var work = nos.map(function (n) { return { n: n, crop: S.crops[n - S.start] }; });
      function upOne(w, tries) {
        var path = 'pqimg/' + setId + '/' + (sol ? 's' : 'q') + w.n + '-' + stamp + '.jpg';
        return b64(w.crop.blob).then(function (data) { return o.call('bj1Upload', { pass: o.pass, path: path, type: 'image/jpeg', data: data }); }).then(function (r) {
          if (!r || !r.ok) { if (tries < 2) return upOne(w, tries + 1); throw new Error((r && r.error) || 'อัปโหลดไม่สำเร็จ'); }
          paths[w.n] = path; done++; $('#x-bar').style.width = Math.round(done / work.length * 100) + '%'; msg.textContent = 'อัปโหลดแล้ว ' + done + '/' + work.length;
        });
      }
      function lane() { if (failed || idx >= work.length) return Promise.resolve(); var w = work[idx++]; return upOne(w, 0).then(lane); }
      Promise.all([lane(), lane(), lane()]).then(function () {
        msg.textContent = 'กำลังบันทึก…';
        if (sol) { var sols = {}; nos.forEach(function (n) { sols[n] = paths[n]; }); return o.call('bj1SetSol', { pass: o.pass, setId: setId, sols: sols }); }
        var code = S.saved = { id: setId, grade: S.grade, chapter: S.chapter, title: S.title || ('คลังข้อสอบ ' + S.chapter), engine: 'bank', labels: S.labels, practice: S.practice,
          items: nos.map(function (n) { return { no: n, img: paths[n], n: S.nch, answer: S.ans[n], level: S.lvl[n] }; }) };
        return o.call('saveSet', { pass: o.pass, code: JSON.stringify(code) });
      }).then(function (r) {
        S.busy = false;
        if (!r || !r.ok) throw new Error((r && r.error) || 'บันทึกไม่สำเร็จ');
        body.innerHTML = '<h3>' + (sol ? 'เพิ่มเฉลยแบบละเอียดแล้ว ' + nos.length + ' ข้อ' : 'บันทึกชุด "' + h(S.chapter) + '" แล้ว · ' + nos.length + ' ข้อ') + '</h3><p class="note">' + (sol ? 'นักเรียนจะเห็นเฉลยละเอียดในหน้าผลสอบเมื่อเปิด "แสดงเฉลยหลังส่ง"' : 'ไปที่ "สร้างตารางสอบ" เลือกชุดนี้ แล้วเลือกว่าจะสุ่มจากคลังหรือเลือกข้อเอง') + '</p>';
        msg.textContent = ''; btnN.disabled = false; btnN.textContent = 'เสร็จ'; btnN.onclick = function () { close(); if (o.onDone) o.onDone(r); };
        if (!sol) {   /* ต่อด้วยเฉลยละเอียดของชุดที่เพิ่งบันทึกได้เลย */
          var more = document.createElement('button'); more.type = 'button'; more.className = 'btn soft'; more.id = 'pqx-more'; more.style.marginTop = '14px'; more.textContent = '+ เพิ่มเฉลยละเอียดเลย (PDF)';
          more.onclick = function () { close(); if (o.onDone) o.onDone(r, S.saved); }; body.appendChild(more);
        }
      }).catch(function (e) {
        S.busy = false; failed = e; msg.textContent = '';
        $('#x-st').innerHTML = '<span style="color:#c33">' + h(e.message || e) + '</span> · กด "ลองอีกครั้ง" ระบบจะอัปโหลดต่อจากเดิม';
        btnN.disabled = false; btnN.textContent = 'ลองอีกครั้ง'; btnN.onclick = function () { step4(nos); };
      });
    }
    step1();
    if (window.PQX_DEBUG) window.PQX_DEBUG(S);
    return { close: close };
  }

  window.PQPdf = { open: open, parseKey: parseKey, parseRanges: parseRanges };
})();
