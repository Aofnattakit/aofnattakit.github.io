// ไฟล์นี้สร้างอัตโนมัติจาก exam/index.html ด้วย tools/build_pq_core.py — ห้ามแก้มือ
/* ===== QGen: ตัวสร้างโจทย์ของ ProofQuiz =====
   - ชุดข้อสอบในตัว: ม.5 ลำดับเลขคณิต (engine "seq-ap")
   - ชุดข้อสอบจาก "รหัสชุดข้อสอบ" (JSON แม่แบบ) ที่ครูวางในหน้าครู — ใช้ตัวคำนวณสูตรที่ปลอดภัย ไม่รันโค้ดใด ๆ
   ทุกชุดสุ่มแบบมี seed: นักเรียนแต่ละคน/แต่ละครั้งได้ตัวเลขไม่ซ้ำ แต่สร้างซ้ำได้เหมือนเดิมเพื่อตรวจคำตอบฝั่งเซิร์ฟเวอร์ */
var QGen = (function () {
  /* ---------------- สุ่มแบบมี seed ---------------- */
  function hashStr(s) {
    var h1 = 0xdeadbeef ^ s.length, h2 = 0x41c6ce57 ^ s.length;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    return h1 >>> 0;
  }
  function rngFrom(seedStr) {
    var a = hashStr(String(seedStr));
    function next() { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    return {
      next: next,
      int: function (lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      shuffle: function (arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(next() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    };
  }

  /* ---------------- รูปแบบตัวเลข ---------------- */
  function roundTo(x, dec) { var p = Math.pow(10, dec == null ? 2 : dec); return Math.round(x * p) / p; }
  function fmt(n, dec) {
    if (typeof n !== 'number') return String(n);
    n = roundTo(n, dec == null ? 4 : dec); if (n === 0) n = 0;
    var s = String(Math.abs(n));
    return n < 0 ? '−' + s : s;
  }
  function par(n) { return typeof n === 'number' && n < 0 ? '(' + fmt(n) + ')' : fmt(n); }
  function sub(n) { var m = '₀₁₂₃₄₅₆₇₈₉'; return String(n).split('').map(function (c) { return m[+c] || c; }).join(''); }
  function sup(n) { var m = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return String(n).split('').map(function (c) { return c === '-' ? '⁻' : (m[+c] || c); }).join(''); }
  function seqList(a1, d, k) { var out = []; for (var i = 0; i < k; i++) out.push(fmt(a1 + i * d)); return out.join(', '); }
  function gseqList(a1, r, k) { var out = [], v = a1; for (var i = 0; i < k; i++) { out.push(fmt(v)); v *= r; } return out.join(', '); }

  /* ตัวเลือก 4 ข้อ: คำตอบ + ตัวลวงจากความผิดพลาดที่พบบ่อย ไม่ซ้ำกัน */
  function buildOptions(r, ans, distractors, o) {
    o = o || {}; var dec = o.dec == null ? 2 : o.dec, step = o.step || 1;
    ans = roundTo(ans, dec);
    var seen = {}, list = [ans]; seen[ans] = 1;
    for (var i = 0; i < distractors.length && list.length < 4; i++) {
      var v = distractors[i];
      if (typeof v !== 'number' || !isFinite(v)) continue;
      v = roundTo(v, dec);
      if (seen[v] || (o.positive && v <= 0) || (o.integer && v !== Math.round(v))) continue;
      seen[v] = 1; list.push(v);
    }
    var k = 1;
    while (list.length < 4 && k < 200) { var c = roundTo(ans + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step, dec); k++; if (!seen[c] && !(o.positive && c <= 0)) { seen[c] = 1; list.push(c); } }
    var order = r.shuffle([0, 1, 2, 3]);
    return { options: order.map(function (i) { return (o.prefix || '') + fmt(list[i], dec) + (o.suffix || ''); }), answer: order.indexOf(0) };
  }

  /* ================= ชุดในตัว: ม.5 ลำดับเลขคณิต ================= */
  function term(a1, d, n) { return a1 + (n - 1) * d; }
  function signedD(r, lo, hi, negP) { var d = r.int(lo, hi); return r.next() < (negP || 0.3) ? -d : d; }
  var SEQ = {
    A: function (r) {
      var a1 = r.int(-12, 25), d = signedD(r, 1, 9, 0.3), shown = r.int(3, 5), k = shown + r.int(2, 6);
      var ans = term(a1, d, k), last = term(a1, d, shown);
      var o = buildOptions(r, ans, [term(a1, d, k - 1), term(a1, d, k + 1), last + (k - shown + 1) * d, a1 + k * d - 2 * d, ans + 2 * d]);
      var names = []; for (var i = 1; i <= shown; i++) names.push('a' + sub(i));
      return { lines: ['ลำดับเลขคณิต ' + names.join(', ') + ', … คือ', seqList(a1, d, shown) + ', …', 'จงหาค่าของ a' + sub(k)], options: o.options, answer: o.answer,
        explain: 'd = ' + fmt(a1 + d) + ' − ' + par(a1) + ' = ' + fmt(d) + ' นับต่อจาก a' + sub(shown) + ' = ' + fmt(last) + ' อีก ' + (k - shown) + ' พจน์: a' + sub(k) + ' = ' + fmt(last) + ' + ' + (k - shown) + ' × ' + par(d) + ' = ' + fmt(ans) };
    },
    B: function (r) {
      var a1 = r.int(-20, 30), d = signedD(r, 2, 12, 0.35), n = r.int(10, 60), ans = term(a1, d, n);
      var o = buildOptions(r, ans, [a1 + n * d, term(a1, d, n - 1), n * d, a1 - (n - 1) * d, a1 * n]);
      return { lines: ['ลำดับเลขคณิตมี a₁ = ' + fmt(a1) + ' และ d = ' + fmt(d), 'จงหาค่าของ a' + sub(n)], options: o.options, answer: o.answer,
        explain: 'a' + sub(n) + ' = a₁ + (n − 1)d = ' + fmt(a1) + ' + (' + n + ' − 1) × ' + par(d) + ' = ' + fmt(a1) + ' + ' + par((n - 1) * d) + ' = ' + fmt(ans) };
    },
    C: function (r, st) {
      st.ops = st.ops || r.shuffle(['+', '−', '×', '÷']); var op = st.ops[(st.ci = (st.ci || 0) + 1) % 4];
      var useList = r.next() < 0.5, a1, d, p, q, ap, aq, tries = 0;
      for (;;) {
        tries++;
        if (op === '×') { a1 = r.int(-8, 10); d = signedD(r, 1, 4, 0.3); p = r.int(2, 9); q = r.int(2, 9); }
        else if (op === '÷') { a1 = r.int(-12, 15); d = signedD(r, 1, 6, 0.3); p = r.int(2, 10); q = r.int(4, 30); }
        else { a1 = r.int(-15, 25); d = signedD(r, 2, 9, 0.3); p = r.int(4, 20); q = r.int(8, 40); }
        if (p === q) continue;
        ap = term(a1, d, p); aq = term(a1, d, q);
        if (op === '÷' && (ap === 0 || Math.abs(ap) === 1 || aq % ap !== 0 || aq / ap === 1 || Math.abs(aq / ap) > 40)) { if (tries < 400) continue; op = '+'; continue; }
        if (op === '×' && (ap === 0 || aq === 0) && tries < 50) continue;
        break;
      }
      var fi = q, se = p; if (op !== '÷' && r.next() < 0.5) { fi = p; se = q; }
      var x = term(a1, d, fi), y = term(a1, d, se), calc = function (A, B) { return op === '+' ? A + B : op === '−' ? A - B : op === '×' ? A * B : A / B; };
      var ans = calc(x, y), xw = term(a1, d, fi + 1), yw = term(a1, d, se + 1), dis = [calc(xw, y), calc(x, yw), calc(xw, yw)];
      if (op === '+') dis.push(x - y); if (op === '−') dis.push(y - x, x + y); if (op === '×') dis.push(-ans, x + y); if (op === '÷') dis.push(-ans, x - y);
      var o = buildOptions(r, ans, dis, { integer: true }), expr = 'a' + sub(fi) + ' ' + op + ' a' + sub(se);
      return { label: 'หาสองพจน์แล้ว' + { '+': 'บวก', '−': 'ลบ', '×': 'คูณ', '÷': 'หาร' }[op] + 'กัน',
        lines: useList ? ['กำหนดลำดับเลขคณิต', seqList(a1, d, 4) + ', …', 'จงหาค่าของ ' + expr] : ['ลำดับเลขคณิตมี a₁ = ' + fmt(a1) + ' และ d = ' + fmt(d), 'จงหาค่าของ ' + expr],
        options: o.options, answer: o.answer,
        explain: (useList ? 'd = ' + fmt(d) + ' → ' : '') + 'a' + sub(fi) + ' = ' + fmt(a1) + ' + ' + (fi - 1) + ' × ' + par(d) + ' = ' + fmt(x) + ', a' + sub(se) + ' = ' + fmt(a1) + ' + ' + (se - 1) + ' × ' + par(d) + ' = ' + fmt(y) + ' → ' + fmt(x) + ' ' + op + ' ' + par(y) + ' = ' + fmt(ans) };
    }
  };
  var BUILTIN = [{
    id: 'M5-SEQ-AP', grade: 'ม.5', chapter: 'ลำดับเลขคณิต', title: 'การหาพจน์ของลำดับเลขคณิต', formula: 'aₙ = a₁ + (n − 1)d', builtin: true, engine: 'seq-ap',
    types: [{ key: 'A', label: 'หาพจน์ถัดไปจากลำดับ', level: 1 }, { key: 'B', label: 'หาพจน์จาก a₁ และ d', level: 2 }, { key: 'C', label: 'หาสองพจน์แล้วบวก ลบ คูณ หาร', level: 3 }]
  }];

  /* ================= ตัวคำนวณสูตร (ปลอดภัย ไม่ใช้ eval) ================= */
  var FN = {
    abs: Math.abs, min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, ceil: Math.ceil, sqrt: Math.sqrt, pow: Math.pow,
    mod: function (a, b) { return ((a % b) + b) % b; },
    gcd: function (a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = b; b = a % b; a = t; } return a; },
    lcm: function (a, b) { return a && b ? Math.abs(a * b) / FN.gcd(a, b) : 0; },
    sign: function (a) { return a > 0 ? 1 : a < 0 ? -1 : 0; },
    rnd: function (x, d) { return roundTo(x, d || 0); },
    fmt: function (x, d) { return fmt(x, d); }, par: par, sub: sub, sup: sup,
    seq: seqList, gseq: gseqList,
    sgn: function (x) { return x < 0 ? '− ' + fmt(Math.abs(x)) : '+ ' + fmt(x); },   // สำหรับเขียน "x + (−3)" เป็น "x − 3"
    coef: function (x) { return x === 1 ? '' : x === -1 ? '−' : fmt(x); },          // สัมประสิทธิ์หน้าตัวแปร
    /* poly(2,'x',-1,'y',5,'') → "2x − y + 5" (ซ่อนเลข 1 หน้าตัวแปร ข้ามพจน์ที่เป็น 0) */
    poly: function () {
      var a = arguments, out = '';
      for (var i = 0; i < a.length; i += 2) {
        var c = +a[i], v = a[i + 1] == null ? '' : String(a[i + 1]); if (!c) continue;
        var body = (v && Math.abs(c) === 1) ? v : fmt(Math.abs(c)) + v;
        out += out ? ' ' + (c < 0 ? '−' : '+') + ' ' + body : (c < 0 ? '−' : '') + body;
      }
      return out || '0';
    }
  };
  function tokenize(src) {
    var t = [], i = 0, s = String(src);
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) { var j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({ k: 'n', v: parseFloat(s.slice(i, j)) }); i = j; continue; }
      if (/[A-Za-z_]/.test(c)) { var j2 = i; while (j2 < s.length && /[A-Za-z0-9_]/.test(s[j2])) j2++; t.push({ k: 'id', v: s.slice(i, j2) }); i = j2; continue; }
      if (c === '"' || c === "'") { var j3 = s.indexOf(c, i + 1); if (j3 < 0) throw new Error('ข้อความไม่มีเครื่องหมายปิด'); t.push({ k: 's', v: s.slice(i + 1, j3) }); i = j3 + 1; continue; }
      var two = s.substr(i, 2);
      if (['==', '!=', '<=', '>=', '&&', '||'].indexOf(two) >= 0) { t.push({ k: 'op', v: two }); i += 2; continue; }
      if ('+-*/%^()<>,!?:'.indexOf(c) >= 0) { t.push({ k: 'op', v: c }); i++; continue; }
      if (c === '−') { t.push({ k: 'op', v: '-' }); i++; continue; }
      if (c === '×') { t.push({ k: 'op', v: '*' }); i++; continue; }
      if (c === '÷') { t.push({ k: 'op', v: '/' }); i++; continue; }
      throw new Error('ไม่รู้จักเครื่องหมาย "' + c + '"');
    }
    return t;
  }
  var CACHE = {};
  function compile(src) {
    if (CACHE[src]) return CACHE[src];
    var t = tokenize(src), p = 0;
    function peek(v) { return t[p] && t[p].k === 'op' && t[p].v === v; }
    function eat(v) { if (!peek(v)) throw new Error('สูตรผิดรูปแบบใกล้ "' + (t[p] ? t[p].v : 'ท้ายสูตร') + '"'); p++; }
    var BIN = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, '^': 8 };
    function expr(minP) {
      var left = unary();
      for (;;) {
        var tk = t[p]; if (!tk || tk.k !== 'op') break;
        if (tk.v === '?' && minP <= 0) { p++; var a = expr(0); eat(':'); var b = expr(0); var c = left; left = (function (c, a, b) { return function (e) { return c(e) ? a(e) : b(e); }; })(c, a, b); continue; }
        var pr = BIN[tk.v]; if (!pr || pr < minP) break;
        p++; var right = expr(tk.v === '^' ? pr : pr + 1);
        left = binop(tk.v, left, right);
      }
      return left;
    }
    function binop(o, l, r) {
      switch (o) {
        case '+': return function (e) { var a = l(e), b = r(e); return (typeof a === 'string' || typeof b === 'string') ? String(typeof a === 'number' ? fmt(a) : a) + String(typeof b === 'number' ? fmt(b) : b) : a + b; };
        case '-': return function (e) { return l(e) - r(e); }; case '*': return function (e) { return l(e) * r(e); };
        case '/': return function (e) { return l(e) / r(e); }; case '%': return function (e) { return l(e) % r(e); };
        case '^': return function (e) { return Math.pow(l(e), r(e)); };
        case '==': return function (e) { return l(e) === r(e); }; case '!=': return function (e) { return l(e) !== r(e); };
        case '<': return function (e) { return l(e) < r(e); }; case '>': return function (e) { return l(e) > r(e); };
        case '<=': return function (e) { return l(e) <= r(e); }; case '>=': return function (e) { return l(e) >= r(e); };
        case '&&': return function (e) { return l(e) && r(e); }; case '||': return function (e) { return l(e) || r(e); };
      }
    }
    function unary() {
      if (peek('-')) { p++; var u = expr(7); return function (e) { return -u(e); }; }
      if (peek('+')) { p++; return unary(); }
      if (peek('!')) { p++; var n = unary(); return function (e) { return !n(e); }; }
      return primary();
    }
    function primary() {
      var tk = t[p++]; if (!tk) throw new Error('สูตรไม่ครบ');
      if (tk.k === 'n') { var v = tk.v; return function () { return v; }; }
      if (tk.k === 's') { var sv = tk.v; return function () { return sv; }; }
      if (tk.k === 'op' && tk.v === '(') { var e = expr(0); eat(')'); return e; }
      if (tk.k === 'id') {
        var name = tk.v;
        if (peek('(')) {
          p++; var args = [];
          if (!peek(')')) { args.push(expr(0)); while (peek(',')) { p++; args.push(expr(0)); } }
          eat(')');
          if (!FN[name]) throw new Error('ไม่รู้จักฟังก์ชัน ' + name);
          var f = FN[name];
          return function (e) { return f.apply(null, args.map(function (a) { return a(e); })); };
        }
        if (name === 'pi') return function () { return Math.PI; };
        if (name === 'true') return function () { return true; }; if (name === 'false') return function () { return false; };
        return function (e) { if (!(name in e)) throw new Error('ไม่มีตัวแปร ' + name); return e[name]; };
      }
      throw new Error('สูตรผิดรูปแบบใกล้ "' + tk.v + '"');
    }
    var fn = expr(0); if (p < t.length) throw new Error('สูตรผิดรูปแบบใกล้ "' + t[p].v + '"');
    CACHE[src] = fn; return fn;
  }
  function evalExpr(src, env) { return compile(String(src))(env); }
  function fill(text, env) {
    return String(text).replace(/\{([^{}]+)\}/g, function (m, ex) { var v = evalExpr(ex, env); return typeof v === 'number' ? fmt(v) : String(v); });
  }

  /* ================= ชุดจากแม่แบบ ================= */
  function rollVars(r, vars, env) {
    Object.keys(vars || {}).forEach(function (k) {
      var spec = vars[k], v;
      if (Array.isArray(spec)) v = r.int(spec[0], spec[1]);
      else if (typeof spec === 'number') v = spec;
      else if (typeof spec === 'string') v = evalExpr(spec, env);
      else if (spec && spec.pick) v = r.pick(spec.pick);
      else if (spec && spec.range) {
        var step = spec.step || 1, lo = spec.range[0], hi = spec.range[1], n = Math.floor((hi - lo) / step), tries = 0;
        do { v = lo + r.int(0, n) * step; if (spec.neg && r.next() < spec.neg) v = -v; tries++; } while (spec.not && spec.not.indexOf(v) >= 0 && tries < 50);
      } else throw new Error('ตัวแปร ' + k + ' กำหนดรูปแบบไม่ถูกต้อง');
      env[k] = v;
    });
    return env;
  }
  function tplQuestion(r, ty) {
    var why = 'where';
    for (var tries = 0; tries < 400; tries++) {
      var env = rollVars(r, ty.vars, {});
      if (ty.where && !ty.where.every(function (w) { return evalExpr(w, env); })) { why = 'where'; continue; }
      var lines = (ty.lines || []).map(function (l) { return fill(l, env); }), o;
      if (ty.choices) {
        var ch = ty.choices.map(function (c) { return fill(c, env); });
        var uniq = {}; ch.forEach(function (c) { uniq[c] = 1; }); if (Object.keys(uniq).length !== ch.length) continue;
        var idx = ch.map(function (c, i) { return i; }), order = ty.keepOrder ? idx : r.shuffle(idx);
        var corr = typeof ty.correct === 'string' ? evalExpr(ty.correct, env) : (ty.correct || 0);
        if (!(corr >= 0 && corr < ch.length)) { why = 'correct'; continue; }
        o = { options: order.map(function (i) { return ch[i]; }), answer: order.indexOf(corr) };
      } else {
        var ans = evalExpr(ty.answer, env);
        if (typeof ans !== 'number' || !isFinite(ans)) { why = 'answer'; continue; }
        var dis = (ty.distractors || []).map(function (d) { try { return evalExpr(d, env); } catch (e) { return NaN; } });
        o = buildOptions(r, ans, dis, { dec: ty.dec, step: ty.step, prefix: ty.prefix, suffix: ty.suffix, positive: ty.positive, integer: ty.integer });
      }
      return { lines: lines, options: o.options, answer: o.answer, explain: ty.explain ? fill(ty.explain, env) : '' };
    }
    throw new Error('แบบ ' + ty.key + ': ' + ({ where: 'สุ่มค่าที่ผ่านเงื่อนไข where ไม่ได้ (ลองขยายช่วงตัวแปร)', answer: 'คำนวณ answer ไม่ได้ (เช่น หารด้วยศูนย์)', choices: 'ตัวเลือกใน choices ซ้ำกัน', correct: 'correct ต้องได้ค่า 0 ถึงจำนวนตัวเลือก − 1' })[why]);
  }

  /* ================= ชุดข้อสอบ ================= */
  var LEVEL_MIN = { 1: 8, 2: 12, 3: 20 }; // วินาที: ตอบถูกเร็วกว่านี้ = น่าสงสัย
  /* ชุดแบบภาพ (engine "bank"): โจทย์เป็นภาพตัดจาก PDF · ตัวเลือกอยู่ในภาพ จึงสลับได้แค่ลำดับข้อ · อ่านภาพ/รูปใช้เวลามากกว่า */
  var BANK_MIN = { 1: 15, 2: 25, 3: 40 };
  var BANK_LABELS = { num: ['1', '2', '3', '4', '5'], thai: ['ก', 'ข', 'ค', 'ง', 'จ'] };
  var LEVEL_TH = { 1: 'ง่าย', 2: 'ปานกลาง', 3: 'ยาก' };
  function normBank(o, set) {
    set.labels = o.labels === 'thai' ? 'thai' : 'num'; set.practice = o.practice === true;
    set.items = (o.items || []).map(function (it, i) {
      var n = Math.max(2, Math.min(5, +it.n || 4)), a = +it.answer;
      if (!(a >= 0 && a < n)) throw new Error('ข้อ ' + (it.no || i + 1) + ' ยังไม่มีเฉลย');
      if (!/^pqimg\/[A-Za-z0-9_\/.-]+$/.test(String(it.img || ''))) throw new Error('ข้อ ' + (it.no || i + 1) + ' ไม่มีภาพโจทย์');
      return { no: +it.no || i + 1, img: String(it.img), n: n, answer: a, level: Math.max(1, Math.min(3, +it.level || 1)), sol: /^pqimg\//.test(String(it.sol || '')) ? String(it.sol) : '' };
    });
    if (!set.items.length) throw new Error('ชุดข้อสอบแบบภาพต้องมีอย่างน้อย 1 ข้อ');
    var seen = {}; set.items.forEach(function (it) { if (seen[it.no]) throw new Error('เลขข้อ ' + it.no + ' ซ้ำ'); seen[it.no] = 1; });
    [1, 2, 3].forEach(function (lv) { var k = set.items.filter(function (it) { return it.level === lv; }).length; if (k) set.types.push({ key: 'L' + lv, label: LEVEL_TH[lv], level: lv, share: k, minTime: BANK_MIN[lv] }); });
    return set;
  }
  /* เลือกข้อ: pick = ครูเลือกเอง (ทุกคนได้ชุดเดียวกัน สลับลำดับ) · ไม่งั้นสุ่ม count ข้อจาก pool (หรือทั้งคลัง) คุมสัดส่วนระดับ */
  function bankExam(set, r, count, opts) {
    opts = opts || {};
    var byNo = {}; set.items.forEach(function (it) { byNo[it.no] = it; });
    var chosen;
    if (opts.pick && opts.pick.length) chosen = opts.pick.map(function (n) { return byNo[n]; }).filter(Boolean);
    else {
      var pool = opts.pool && opts.pool.length ? opts.pool.map(function (n) { return byNo[n]; }).filter(Boolean) : set.items.slice();
      count = Math.min(count || pool.length, pool.length);
      var groups = [1, 2, 3].map(function (lv) { return r.shuffle(pool.filter(function (it) { return it.level === lv; })); }).filter(function (g) { return g.length; });
      var tot = pool.length, take = groups.map(function (g) { return Math.floor(count * g.length / tot); }), left = count - take.reduce(function (a, b) { return a + b; }, 0);
      for (var i = groups.length - 1; left > 0; i = (i - 1 + groups.length) % groups.length) { if (take[i] < groups[i].length) { take[i]++; left--; } }
      chosen = [].concat.apply([], groups.map(function (g, gi) { return g.slice(0, take[gi]); }));
    }
    var labs = BANK_LABELS[set.labels] || BANK_LABELS.num;
    return r.shuffle(chosen).map(function (it) {
      return { type: 'L' + it.level, label: 'โจทย์ภาพ', level: it.level, minTime: BANK_MIN[it.level], lines: [], img: it.img, sol: it.sol, srcNo: it.no, options: labs.slice(0, it.n), answer: it.answer, explain: '' };
    });
  }
  function normSet(o) {
    if (!o || typeof o !== 'object') throw new Error('รหัสชุดข้อสอบต้องเป็นวัตถุ JSON');
    var set = { id: String(o.id || '').trim(), grade: String(o.grade || '').trim(), chapter: String(o.chapter || '').trim(), title: String(o.title || o.chapter || '').trim(), formula: String(o.formula || ''),
      weights: o.weights, engine: o.engine || 'template', builtin: !!o.builtin, types: [] };
    if (!/^[A-Za-z0-9_-]{2,40}$/.test(set.id)) throw new Error('id ต้องเป็นภาษาอังกฤษ ตัวเลข - หรือ _ ยาว 2–40 ตัว');
    if (!set.grade || !set.chapter) throw new Error('ต้องมี grade และ chapter');
    if (set.engine === 'bank') return normBank(o, set);
    (o.types || []).forEach(function (t, i) {
      var key = String(t.key || String.fromCharCode(65 + i));
      var lv = Math.max(1, Math.min(3, +t.level || 1));
      set.types.push({ key: key, label: String(t.label || 'แบบ ' + key), level: lv, share: t.share == null ? 1 : Math.max(0, +t.share), minTime: +t.minTime || LEVEL_MIN[lv],
        vars: t.vars, where: t.where, lines: t.lines, answer: t.answer, distractors: t.distractors, explain: t.explain, choices: t.choices, correct: t.correct, keepOrder: !!t.keepOrder,
        dec: t.dec, step: t.step, prefix: t.prefix, suffix: t.suffix, positive: t.positive, integer: t.integer });
    });
    if (!set.types.length) throw new Error('ต้องมีแบบโจทย์อย่างน้อย 1 แบบใน types');
    set.types.forEach(function (t) {
      if (set.engine !== 'template') return;
      if (!t.lines || !t.lines.length) throw new Error('แบบ ' + t.key + ' ไม่มี lines (ข้อความโจทย์)');
      if (!t.choices && !t.answer) throw new Error('แบบ ' + t.key + ' ไม่มี answer');
      if (t.choices && t.choices.length < 2) throw new Error('แบบ ' + t.key + ' ต้องมี choices อย่างน้อย 2 ตัว');
    });
    return set;
  }
  function parseSetCode(text) {
    var s = String(text || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('ไม่พบรหัสชุดข้อสอบ (ต้องขึ้นต้นด้วย { และจบด้วย })');
    var o; try { o = JSON.parse(s.slice(a, b + 1)); } catch (e) { throw new Error('รหัสชุดข้อสอบไม่ใช่ JSON ที่ถูกต้อง: ' + e.message); }
    o.engine = o.engine === 'bank' ? 'bank' : 'template'; o.builtin = false;
    return normSet(o);
  }
  /* จำนวนข้อแต่ละแบบ: ตามสัดส่วน share เศษให้แบบที่ยากกว่าก่อน (ม.5 ลำดับเลขคณิต 10 ข้อ = 3 / 3 / 4) */
  function mix(set, count) {
    var ts = set.types, tot = ts.reduce(function (a, t) { return a + t.share; }, 0) || 1;
    var n = ts.map(function (t) { return Math.floor(count * t.share / tot); }), left = count - n.reduce(function (a, b) { return a + b; }, 0);
    var order = ts.map(function (t, i) { return i; }).sort(function (a, b) { return (ts[b].level - ts[a].level) || (b - a); });
    for (var i = 0; left > 0; i++, left--) n[order[i % order.length]]++;
    return n;
  }
  function generateExam(set, seedStr, count, opts) {
    count = count || 10;
    if (set.engine === 'bank') return bankExam(set, rngFrom(String(seedStr) + '|' + set.id), count, opts).map(function (q, i) { q.no = i + 1; return q; });
    var r = rngFrom(String(seedStr) + '|' + set.id), n = mix(set, count), out = [], st = {};
    set.types.forEach(function (t, ti) {
      for (var i = 0; i < n[ti]; i++) {
        var q = set.engine === 'seq-ap' ? SEQ[t.key](r, st) : tplQuestion(r, t);
        out.push({ type: t.key, label: q.label || t.label, level: t.level, minTime: t.minTime || LEVEL_MIN[t.level], lines: q.lines, options: q.options, answer: q.answer, explain: q.explain });
      }
    });
    return out.map(function (q, i) { q.no = i + 1; return q; });
  }
  function publicExam(exam) { return exam.map(function (q) { var o = { no: q.no, type: q.type, label: q.label, level: q.level, lines: q.lines, options: q.options, minTime: q.minTime }; if (q.img) o.img = q.img; return o; }); }
  /* ตรวจชุดข้อสอบ: สร้างหลายชุดแล้วเช็กว่าไม่มีข้อผิดพลาด ตัวเลือกไม่ซ้ำ */
  function validateSet(set, runs, count) {
    runs = runs || 200; count = count || 10;
    var problems = [], t0 = Date.now();
    for (var i = 0; i < runs; i++) {
      var ex;
      try { ex = generateExam(set, 'check-' + i, count); } catch (e) { return { ok: false, error: e.message }; }
      for (var j = 0; j < ex.length; j++) {
        var q = ex[j], u = {};
        q.options.forEach(function (o) { u[o] = 1; });
        if (Object.keys(u).length !== q.options.length) problems.push('ข้อแบบ ' + q.type + ' มีตัวเลือกซ้ำ: ' + q.options.join(' | '));
        if (q.options.some(function (o) { return /NaN|undefined|Infinity/.test(o); }) || q.lines.some(function (l) { return /NaN|undefined|Infinity/.test(l); })) problems.push('ข้อแบบ ' + q.type + ' มีค่าที่คำนวณไม่ได้: ' + q.lines.join(' / '));
        if (problems.length >= 5) return { ok: false, error: problems.join('\n') };
      }
      if (Date.now() - t0 > 8000) break;
    }
    return { ok: true, mix: mix(set, count) };
  }

  return { hash: hashStr, BUILTIN: BUILTIN, generateExam: generateExam, publicExam: publicExam, mix: mix, parseSetCode: parseSetCode, normSet: normSet, validateSet: validateSet, evalExpr: evalExpr, fill: fill, rngFrom: rngFrom, fmt: fmt };
})();

/* ===== Core: ตรรกะหลังบ้านของ ProofQuiz (ใช้ร่วมกันทั้งโหมดทดลองในเบราว์เซอร์ และ Google Apps Script)
   store: getSettings/saveSettings, getRoster/saveRoster, getRounds/saveRounds, getSets/saveSets,
          getAttempts(examId,sid), listAttempts(examId), putAttempt(a), deleteAttempts(examId,sid), dropRound(examId),
          listSummary(), putSummary(row), deleteSummary(examId,sid)
   แนวคิด: รายชื่อชุดเดียว · คลังชุดข้อสอบ · รอบสอบ = ชุดข้อสอบ + ห้อง + เวลาเปิด-ปิด + จำนวนครั้ง
           ผลแต่ละครั้งผูกกับ รหัสรอบ + เลขประจำตัว + ครั้งที่ · สมุดคะแนนเก็บครั้งที่ดีที่สุด ===== */
var Core = (function () {
  var DEFAULTS = {
    appTitle: 'ProofQuiz', tagline: 'คิดเอง สอบจริง', teacherPass: '1234', weights: '1,2,3', fullScore: 5, rooms: '',
    periods: 'คาบ 1,08:30,09:20\nคาบ 2,09:20,10:10\nคาบ 3,10:10,11:00\nคาบ 4,11:00,11:50\nคาบ 5,12:50,13:40\nคาบ 6,13:40,14:30\nคาบ 7,14:30,15:20\nคาบ 8,15:20,16:10',
    joinCode: '', rosterLocked: false, showAnswers: true, showNames: true, passMark: 3, codeSecret: '', codeMin: 5
  };
  var MAX_EVENTS = 400, GRACE = 45000, CODE_MINS = [1, 3, 5, 10, 0, -1];   // อายุรหัสเริ่มสอบ (นาที) · 0 = รหัสเดียวทั้งรอบ · -1 = ไม่ใช้รหัสทุกรอบ

  function bool(v) { return v === true || v === 'true' || v === 'TRUE'; }
  function settings(store) {
    var s = store.getSettings() || {}, out = {};
    for (var k in DEFAULTS) out[k] = (s[k] === undefined || s[k] === '') ? DEFAULTS[k] : s[k];
    out.rosterLocked = bool(out.rosterLocked); out.showAnswers = bool(out.showAnswers); out.showNames = bool(out.showNames);
    out.fullScore = +out.fullScore || 5; out.passMark = Math.max(0, Math.min(out.fullScore, +out.passMark || Math.ceil(out.fullScore * 0.6)));
    out.codeMin = CODE_MINS.indexOf(+out.codeMin) >= 0 ? +out.codeMin : DEFAULTS.codeMin;
    out.w = parseWeights(out.weights);
    out.roomList = String(out.rooms).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    out.periodList = String(out.periods).split(/\r?\n/).map(function (l) { var p = l.split(',').map(function (x) { return x.trim(); }); return /^\d{1,2}:\d{2}$/.test(p[1]) && /^\d{1,2}:\d{2}$/.test(p[2]) ? { name: p[0], start: p[1], end: p[2] } : null; }).filter(Boolean);
    return out;
  }
  function parseWeights(v) { var w = Array.isArray(v) ? v : String(v).split(','); w = w.map(function (x) { return Math.max(0, +x || 0); }); return { 1: w[0] || 1, 2: w[1] || 2, 3: w[2] || 3 }; }

  /* ---------- คลังชุดข้อสอบ ---------- */
  var setCache = {};
  function allSets(store) {
    var out = QGen.BUILTIN.map(function (b) { return QGen.normSet(b); });
    (store.getSets() || []).forEach(function (row) {
      try { var key = row.id + '|' + String(row.code).length; if (!setCache[key]) setCache[key] = QGen.parseSetCode(row.code); out.push(setCache[key]); } catch (e) {}
    });
    return out;
  }
  function findSet(sets, id) { for (var i = 0; i < sets.length; i++) if (sets[i].id === id) return sets[i]; return null; }
  function setMeta(set) { var m = { id: set.id, grade: set.grade, chapter: set.chapter, title: set.title, formula: set.formula, builtin: set.builtin, types: set.types.map(function (t) { return { key: t.key, label: t.label, level: t.level, share: t.share }; }) };
    if (set.engine === 'bank') { m.engine = 'bank'; m.labels = set.labels; m.practice = set.practice; m.items = set.items.map(function (it) { return { no: it.no, level: it.level, n: it.n, sol: !!it.sol }; }); }
    return m; }

  /* ---------- รอบสอบ ---------- */
  function intList(v) { var seen = {}, out = []; (Array.isArray(v) ? v : []).forEach(function (x) { x = Math.round(+x); if (x > 0 && !seen[x]) { seen[x] = 1; out.push(x); } }); return out; }
  function normRound(r) {
    var pick = intList(r.pick).slice(0, 120);
    var o = { examId: String(r.examId), title: String(r.title || 'รอบสอบ'), setId: String(r.setId || ''), rooms: (r.rooms || []).map(String).filter(Boolean),
      pick: pick, pool: intList(r.pool).slice(0, 500),
      count: pick.length ? pick.length : Math.max(3, Math.min(120, +r.count || 10)), durationMin: Math.max(0, Math.min(180, r.durationMin == null || r.durationMin === '' ? 20 : +r.durationMin)),
      maxAttempts: Math.max(0, Math.min(20, r.maxAttempts == null || r.maxAttempts === '' ? 1 : +r.maxAttempts)),
      status: ['open', 'closed', 'scheduled'].indexOf(r.status) >= 0 ? r.status : 'closed', openAt: +r.openAt || 0, closeAt: +r.closeAt || 0, created: +r.created || 0,
      startCode: r.startCode === true || r.startCode === 'true', revealed: !!r.revealed, sids: (r.sids || []).map(String).filter(Boolean), retakeOf: String(r.retakeOf || ''), capScore: Math.max(0, +r.capScore || 0) };
    /* ต่อเวลา/ปิดเฉพาะห้อง: ext = ประวัติการต่อเวลา · roomClose = เวลาปิดของห้องที่ต่างจากรอบ · roomOff = ห้องที่ครูปิดแล้ว (เก็บเมื่อมีเท่านั้น) */
    var ext = (r.ext || []).slice(-200).map(function (e) { return { id: String(e.id), room: String(e.room || ''), sid: String(e.sid || ''), min: Math.max(1, Math.min(60, +e.min || 0)), at: +e.at || 0 }; });
    var off = (r.roomOff || []).map(String).filter(function (x) { return o.rooms.indexOf(x) >= 0; }), rc = {}, k;
    for (k in (r.roomClose || {})) if (o.rooms.indexOf(k) >= 0 && +r.roomClose[k]) rc[k] = +r.roomClose[k];
    if (ext.length) o.ext = ext; if (off.length) o.roomOff = off; if (Object.keys(rc).length) o.roomClose = rc;
    return o;
  }
  /* รอบที่ดูแลเป็นก้อนเดียว (สอบซ่อมตามรายชื่อ หรือไม่ได้เลือกห้อง) */
  function whole(r) { return !!(r.sids && r.sids.length) || !r.rooms.length; }
  /* มุมมองของรอบสำหรับนักเรียน/ห้องหนึ่ง: เวลาปิดและสถานะของห้องนั้นจริง ๆ */
  function forStu(r, st) {
    var xa = st && st.xa && r.maxAttempts ? (+st.xa[r.examId] || 0) : 0;   // คูปองสอบซ่อมจากบัตรสะสมแต้ม Smart Learn = ทำเพิ่มได้
    if (!r.ext && !r.roomOff && !r.roomClose && !xa) return r;
    var o = {}, k; for (k in r) if (k !== 'roomOff' && k !== 'roomClose' && k !== 'ext') o[k] = r[k];
    if (r.setGrade) tagGrade(o, r.setGrade);
    if (!whole(r)) { if ((r.roomOff || []).indexOf(String(st.room)) >= 0) o.status = 'closed'; if ((r.roomClose || {})[st.room]) o.closeAt = r.roomClose[st.room]; }
    if (o.closeAt && st.sid) (r.ext || []).forEach(function (e) { if (e.sid && e.sid === String(st.sid)) o.closeAt += e.min * 60000; });
    if (xa) o.maxAttempts = r.maxAttempts + xa;
    return o;
  }
  /* เวลาปิดช้าที่สุดของรอบ (รวมห้อง/คนที่ต่อเวลา) */
  function closeMax(r) {
    if (!r.closeAt || (!r.ext && !r.roomOff && !r.roomClose)) return r.closeAt;
    var m = 0, off = r.roomOff || [], per = {};
    (whole(r) ? [''] : r.rooms.filter(function (x) { return off.indexOf(x) < 0; })).forEach(function (x) { m = Math.max(m, (r.roomClose || {})[x] || r.closeAt); });
    (r.ext || []).forEach(function (e) { if (e.sid && off.indexOf(e.room) < 0) per[e.sid] = Math.max(per[e.sid] || 0, forStu(r, { sid: e.sid, room: e.room }).closeAt); });
    for (var k in per) m = Math.max(m, per[k]);
    return m || r.closeAt;
  }
  /* บวกเวลาที่ครูต่อให้ลงในกำหนดส่งของครั้งที่กำลังทำ · คิดจาก dl0 (กำหนดเดิม) ทุกครั้ง จึงไม่บวกซ้ำ */
  function applyExt(a, r, room) {
    if (a.status !== 'doing' || !r || (!r.ext && a.dl0 == null)) return a;
    var m = 0; (r.ext || []).forEach(function (e) { if (e.at >= a.startedAt && (e.sid ? e.sid === String(a.sid) : whole(r) || !e.room || e.room === String(room))) m += e.min; });
    if (m || a.dl0 != null) { if (a.dl0 == null) a.dl0 = a.deadline; a.deadline = a.dl0 + m * 60000; }
    a.extMin = m; return a;
  }
  /* ทุกที่ที่อ่านครั้งที่ทำ ได้กำหนดส่งที่รวมเวลาต่อแล้ว */
  function withExt(store) {
    var w = Object.create(store), rm = null, by = null;
    function round(ex) { if (!by) { by = {}; (store.getRounds() || []).forEach(function (r) { by[r.examId] = r; }); } var r = by[ex]; return r && r.ext ? normRound(r) : r ? { rooms: [], ext: null } : null; }
    function room(a) { if (a.room) return a.room; if (!rm) { rm = {}; (store.getRoster() || []).forEach(function (x) { rm[x.sid] = x.room; }); } return rm[a.sid] || ''; }
    function ap(list, ex) { if (list.some(function (a) { return a.status === 'doing'; })) { var r = round(ex); if (r) list.forEach(function (a) { applyExt(a, r, room(a)); }); } return list; }
    w.getAttempts = function (ex, sid) { return ap(store.getAttempts(ex, sid), String(ex)); };
    w.listAttempts = function (ex) { return ap(store.listAttempts(ex), String(ex)); };
    w.saveRounds = function (v) { by = null; return store.saveRounds(v); };
    return w;
  }
  /* รอบที่ไม่ได้เลือกห้อง (ข้อมูลเก่า): ใช้ได้เฉพาะชั้นของชุดข้อสอบ · เก็บชั้นไว้แบบไม่ถูกบันทึก (non-enumerable) */
  function tagGrade(r, g) { Object.defineProperty(r, 'setGrade', { value: g || '', enumerable: false, configurable: true }); return r; }
  function rounds(store) {
    var sets = null;
    return (store.getRounds() || []).map(normRound).map(function (r) {
      if (r.rooms.length || (r.sids && r.sids.length)) return r;
      sets = sets || allSets(store); return tagGrade(r, (findSet(sets, r.setId) || {}).grade);
    });
  }
  function findRound(list, id) { for (var i = 0; i < list.length; i++) if (list[i].examId === String(id)) return list[i]; return null; }
  function state(r, now) {
    if (r.status === 'open') return 'open';
    if (r.status === 'closed') return 'closed';
    if (now < r.openAt) return 'upcoming';
    if (r.closeAt && now >= closeMax(r)) return 'ended';
    return 'open';
  }
  function roomOk(r, room) { return r.rooms.length ? r.rooms.indexOf(String(room)) >= 0 : !r.setGrade || gradeOf(room) === r.setGrade; }
  /* รอบสอบซ่อมเห็นเฉพาะรายชื่อที่กำหนด รอบปกติเห็นตามห้อง */
  function canSee(r, st) { return r.sids && r.sids.length ? r.sids.indexOf(String(st.sid)) >= 0 : roomOk(r, st.room); }
  /* รหัสเริ่มสอบ 4 หลัก เปลี่ยนตามเวลาที่ครูตั้ง (ค่าเริ่มต้น 5 นาที) และยังรับรหัสก่อนหน้าอีก 1 ช่วง · คำนวณจากรหัสลับฝั่งเซิร์ฟเวอร์ (ไม่ต้องเก็บ) */
  function codeAt(s, examId, w) { return String(1000 + (QGen.hash(String(s.codeSecret || s.teacherPass) + '|' + examId + '|' + w) % 9000)); }
  function codeOn(s, r) { return !!r.startCode && s.codeMin !== -1; }
  function codeWin(s) { return Math.max(0, s.codeMin) * 60000; }
  function codeSlot(s, now) { return s.codeMin > 0 ? Math.floor(now / codeWin(s)) : 'all'; }
  function codeOk(s, r, code, now) { var w = codeSlot(s, now); code = String(code || '').trim(); return code === codeAt(s, r.examId, w) || (s.codeMin > 0 && code === codeAt(s, r.examId, w - 1)); }
  function gradeOf(room) { var m = String(room || '').match(/^(\d+)/); return m ? 'ม.' + m[1] : ''; }
  function withState(r, now) { var o = {}; for (var k in r) o[k] = r[k]; o.state = state(r, now); if (r.setGrade) tagGrade(o, r.setGrade);
    o.closeMax = closeMax(r); o.perRoom = (whole(r) ? [''] : r.rooms).map(function (x) { var v = forStu(r, { sid: '', room: x }); return { room: x, state: state(v, now), closeAt: v.status === 'scheduled' ? v.closeAt : 0 }; });
    return o; }

  /* ---------- นักเรียน ---------- */
  function findStudent(store, sid) { sid = String(sid || '').trim(); var r = store.getRoster() || []; for (var i = 0; i < r.length; i++) if (String(r[i].sid) === sid) return r[i]; return null; }
  function err(msg, code) { return { ok: false, error: msg, code: code }; }
  function token() { var s = ''; for (var i = 0; i < 4; i++) s += Math.floor(Math.random() * 1e9).toString(36); return s; }
  function auth(store, p) {
    var st = findStudent(store, p.sid);
    if (!st) return { e: err('ไม่พบเลขประจำตัวนี้ ถ้าเข้าครั้งแรกให้กด "ลงทะเบียนครั้งแรก"', 'nouser') };
    if (String(st.pin || '') !== String(p.pin || '').trim()) return { e: err('PIN ไม่ถูกต้อง ถ้าลืม PIN ให้แจ้งครู') };
    return { st: st };
  }
  function pubStudent(st) { return { sid: st.sid, name: st.name, room: st.room }; }

  /* ---------- คะแนน: ถ่วงน้ำหนักตามความยาก แปลงเป็นคะแนนเต็ม ปัดเป็นจำนวนเต็ม ---------- */
  function seedOf(round, att) { return round.examId + '|' + att.sid + '|' + att.no; }
  function grade(att, s, round, set) {
    var exam = QGen.generateExam(set, seedOf(round, att), round.count, { pick: round.pick, pool: round.pool }), w = set.weights ? parseWeights(set.weights) : s.w;
    var correct = 0, raw = 0, rawMax = 0, detail = [];
    for (var i = 0; i < exam.length; i++) {
      var a = (att.answers || [])[i] || {}, q = exam[i], ok = a.choice === q.answer, wt = w[q.level];
      rawMax += wt; if (ok) { correct++; raw += wt; }
      detail.push({ type: q.type, label: q.label, level: q.level, ok: ok, ms: a.ms || 0, w: wt });
    }
    var scaled = rawMax ? raw * s.fullScore / rawMax : 0;
    return { exam: exam, correct: correct, total: exam.length, raw: raw, rawMax: rawMax, score: Math.floor(Math.round(scaled * 1e6) / 1e6 + 0.5), detail: detail, w: w };
  }

  /* ---------- คะแนนความเสี่ยง (สัญญาณเตือน ไม่ใช่คำตัดสิน) ---------- */
  function computeRisk(att, exam) {
    var ev = att.events || [], ans = att.answers || [], flags = [], pts = 0;
    function add(p, code, text) { pts += p; flags.push({ code: code, pts: p, text: text }); }
    var aways = ev.filter(function (e) { return e.t === 'away' && e.ms >= 2000; }), awayMs = aways.reduce(function (a, e) { return a + e.ms; }, 0);
    /* ออกสั้น ๆ 2–5 วินาที (แถบแจ้งเตือน สายเข้า): 2 ครั้งแรกไม่คิด ครั้งต่อไปครั้งละ 4 */
    var brief = aways.filter(function (e) { return e.ms < 5000; }).length, wa = Math.min(30, (aways.length - brief) * 8 + Math.max(0, brief - 2) * 4);
    if (aways.length) add(wa, 'away', 'ออกจากหน้าข้อสอบ ' + aways.length + ' ครั้ง รวม ' + Math.round(awayMs / 1000) + ' วินาที');
    if (awayMs >= 90000) add(20, 'awayLong', 'อยู่นอกหน้าข้อสอบนานเกิน 1.5 นาที'); else if (awayMs >= 30000) add(10, 'awayLong', 'อยู่นอกหน้าข้อสอบนานเกิน 30 วินาที');
    var locks = ev.filter(function (e) { return e.t === 'lock'; });
    if (locks.length) add(0, 'lock', 'หน้าจอน่าจะดับเอง ' + locks.length + ' ครั้ง (ไม่นับเป็นความเสี่ยง)');
    /* กดค้าง 2 ครั้งแรกไม่คิด (นิ้วแตะค้างตอนอ่านโจทย์) */
    var press = ev.filter(function (e) { return e.t === 'longpress'; }).length, cps = ev.filter(function (e) { return e.t === 'copy' || e.t === 'select'; }).length, copies = press + cps;
    if (copies) add(Math.min(15, (cps + Math.max(0, press - 2)) * 5), 'copy', 'พยายามคัดลอก/กดค้างที่โจทย์ ' + copies + ' ครั้ง');
    /* 'splitv' = แบ่งจอที่แยกออกจากการหมุนจอแล้ว · 'split' (แบบเดิม) แยกไม่ได้ จึงไม่คิดคะแนน */
    var splits = ev.filter(function (e) { return e.t === 'splitv'; }).length, turned = ev.filter(function (e) { return e.t === 'split'; }).length;
    if (turned) add(0, 'turn', 'หน้าจอเปลี่ยนขนาด ' + turned + ' ครั้ง (อาจเป็นการหมุนจอ ไม่นับเป็นความเสี่ยง)');
    if (splits) add(Math.min(20, splits * 10), 'split', 'หน้าจอถูกย่อ/แบ่งจอ ' + splits + ' ครั้ง (อาจเปิดแอปอื่นคู่กัน)');
    var fsExit = ev.filter(function (e) { return e.t === 'fsexit'; }).length;
    if (fsExit) add(0, 'fs', 'ออกจากโหมดเต็มจอ ' + fsExit + ' ครั้ง');
    var reloads = ev.filter(function (e) { return e.t === 'resume'; }).length;
    if (reloads >= 2) add(0, 'resume', 'เปิดหน้าข้อสอบใหม่ ' + reloads + ' ครั้ง');
    var quick = 0, fast = 0, lv = { 1: [0, 0], 3: [0, 0] };
    for (var i = 0; i < exam.length; i++) {
      var a = ans[i] || {}, q = exam[i], ok = a.choice === q.answer;
      if (a.afterAway && ok) quick++;
      if (ok && a.ms > 0 && a.ms < q.minTime * 1000) fast++;
      if (lv[q.level]) { lv[q.level][0]++; if (ok) lv[q.level][1]++; }
    }
    if (quick) add(Math.min(36, quick * 12), 'afterAway', 'ตอบถูกทันทีหลังกลับจากนอกหน้าข้อสอบ ' + quick + ' ข้อ');
    /* คิดเร็วอย่างเดียวโดยไม่เคยออกนอกหน้า = น่าจะแม่นจริง ไม่ถึงเกณฑ์เฝ้าระวัง */
    if (fast >= 2) add(Math.min(aways.length ? 24 : 8, fast * 6), 'fast', 'ตอบถูกเร็วกว่าเวลาคิดขั้นต่ำ ' + fast + ' ข้อ');
    if (lv[3][0] >= 2 && lv[3][1] === lv[3][0] && lv[1][0] >= 2 && lv[1][1] / lv[1][0] <= 0.5) add(10, 'pattern', 'ข้อยากถูกทั้งหมดแต่ข้อง่ายผิดครึ่งหนึ่งขึ้นไป');
    pts = Math.min(100, pts);
    return { score: pts, level: riskLevel(pts), flags: flags };
  }
  function riskLevel(p) { return p >= 45 ? 'high' : p >= 20 ? 'watch' : 'low'; }

  function sanitizeAnswers(list, n) {
    var out = [];
    for (var i = 0; i < n; i++) { var a = (list || [])[i] || {}; out.push({ choice: (a.choice >= 0 && a.choice <= 3) ? +a.choice : -1, ms: Math.max(0, Math.min(36e5, +a.ms || 0)), changes: +a.changes || 0, afterAway: !!a.afterAway }); }
    return out;
  }
  function mergeEvents(att, evs) {
    att.events = (att.events || []).concat((evs || []).slice(0, 100).map(function (e) { return { t: String(e.t).slice(0, 12), q: +e.q || 0, ms: +e.ms || 0, at: +e.at || 0 }; }));
    if (att.events.length > MAX_EVENTS) att.events = att.events.slice(-MAX_EVENTS);
  }

  /* ---------- ปิดครั้งที่ทำ: ให้คะแนน + อัปเดตสมุดคะแนน ---------- */
  function finalize(store, s, round, set, att, now, auto) {
    var g = grade(att, s, round, set), risk = computeRisk(att, g.exam);
    att.status = 'done'; att.score = g.score; att.raw = g.raw; att.rawMax = g.rawMax; att.correct = g.correct; att.total = g.total; att.rawScore = g.score;
    if (round.capScore && g.score > round.capScore) { att.score = round.capScore; att.raw = Math.min(g.raw, Math.floor(g.rawMax * round.capScore / s.fullScore)); att.scoreCapped = true; }
    var end = Math.min(now, att.deadline + 30000); att.timeMs = Math.max(0, end - att.startedAt); att.submittedAt = now;
    att.answered = (att.answers || []).filter(function (x) { return x.choice >= 0; }).length;
    att.risk = risk.score; att.riskLevel = risk.level; att.flags = risk.flags; att.auto = auto || ''; att.away = false;
    store.putAttempt(att);
    updateSummary(store, s, round, att.sid, now);
    return att;
  }
  function isExpired(att, round, now) { return att.status === 'doing' && (now > att.deadline + GRACE || (state(round, now) !== 'open' && now - att.lastSeen > GRACE)); }
  function sweep(store, s, round, set, list, now) {
    var changed = false;
    list.forEach(function (a) { if (a.status === 'doing' && isExpired(a, forStu(round, { sid: a.sid, room: a.room || (findStudent(store, a.sid) || {}).room }), now)) { finalize(store, s, round, set, a, now, now > a.deadline ? 'หมดเวลา' : 'ปิดรอบสอบ'); changed = true; } });
    return changed;
  }
  function best(list) {
    var done = list.filter(function (a) { return a.status === 'done'; });
    done.sort(function (a, b) { return ((+b.raw || 0) - (+a.raw || 0)) || (a.timeMs - b.timeMs) || (a.no - b.no); });
    return done[0] || null;
  }
  function updateSummary(store, s, round, sid, now) {
    var list = store.getAttempts(round.examId, sid), b = best(list), done = list.filter(function (a) { return a.status === 'done'; });
    if (!b) { store.deleteSummary(round.examId, sid); return; }
    var maxRisk = Math.max.apply(null, done.map(function (a) { return +a.risk || 0; }));
    var st = findStudent(store, sid) || {};
    store.putSummary({ examId: round.examId, setId: round.setId, sid: String(sid), name: st.name || '', room: st.room || '', score: b.score, full: s.fullScore, raw: b.raw, rawMax: b.rawMax, correct: b.correct, total: b.total,
      timeMs: b.timeMs, bestNo: b.no, attempts: done.length, retake: !!round.retakeOf, retakeOf: round.retakeOf, maxRisk: maxRisk, riskLevel: riskLevel(maxRisk), lastAt: Math.max.apply(null, done.map(function (a) { return a.submittedAt || 0; })) || now });
  }

  /* อันดับจากสมุดคะแนน: คะแนนดิบมากก่อน แล้วเวลาน้อยก่อน */
  function rankRows(rows) {
    rows.sort(function (a, b) { return ((+b.raw || 0) - (+a.raw || 0)) || (a.timeMs - b.timeMs); });
    var rank = 0, prev = null;
    return rows.map(function (x, i) { if (!prev || +prev.raw !== +x.raw || prev.timeMs !== x.timeMs) rank = i + 1; prev = x; var y = {}; for (var k in x) y[k] = x[k]; y.rank = rank; return y; });
  }
  function bestPerSid(rows) {
    var m = {};
    rows.forEach(function (r) { var c = m[r.sid]; if (!c || (+r.raw > +c.raw) || (+r.raw === +c.raw && r.timeMs < c.timeMs)) m[r.sid] = r; });
    return Object.keys(m).map(function (k) { return m[k]; });
  }

  /* ---------- หน้าหลักของนักเรียน ---------- */
  function home(store, s, st, now) {
    var all = rounds(store), sets = allSets(store), summ = (store.listSummary() || []).filter(function (x) { return String(x.sid) === String(st.sid); }), sm = {};
    summ.forEach(function (x) { sm[x.examId] = x; });
    var list = [], history = [], closed = [];
    all.filter(function (r) { return canSee(r, st); }).map(function (r) { return forStu(r, st); }).forEach(function (r) {
      var stt = state(r, now), set = findSet(sets, r.setId) || {}, sum = sm[r.examId];
      var used = sum ? sum.attempts : 0, doing = false;
      if (stt === 'open') {
        var atts = store.getAttempts(r.examId, st.sid);
        if (set.id && sweep(store, s, r, set, atts, now)) { atts = store.getAttempts(r.examId, st.sid); sum = (store.listSummary() || []).filter(function (x) { return x.examId === r.examId && String(x.sid) === String(st.sid); })[0]; }
        doing = atts.some(function (a) { return a.status === 'doing'; }); used = atts.filter(function (a) { return a.status === 'done'; }).length;
      }
      var item = { examId: r.examId, setId: set.id && !(set.engine === 'bank' && !set.practice) ? set.id : '', title: r.title, setTitle: set.title && set.title !== set.chapter ? set.title : '', bank: set.engine === 'bank', chapter: set.chapter || '', grade: set.grade || '', state: stt, openAt: r.openAt, closeAt: r.status === 'scheduled' ? r.closeAt : 0, durationMin: r.durationMin, count: r.count,
        maxAttempts: r.maxAttempts, used: used, doing: doing, best: sum ? sum.score : null, full: s.fullScore, startCode: codeOn(s, r), retake: !!r.retakeOf, capScore: r.capScore };
      item.canStart = stt === 'open' && (doing || !r.maxAttempts || used < r.maxAttempts);
      if (stt === 'open' || (stt === 'upcoming' && r.openAt - now < 14 * 864e5)) list.push(item);
      else if (stt !== 'upcoming') closed.push(item);
      if (sum) history.push({ examId: r.examId, title: r.title, chapter: item.chapter, grade: item.grade, score: sum.score, full: s.fullScore, attempts: sum.attempts, improved: +sum.bestNo > 1, retake: !!r.retakeOf, lastAt: sum.lastAt });
      else if (stt === 'ended' && now - r.closeAt < 30 * 864e5) history.push({ examId: r.examId, title: r.title, chapter: item.chapter, grade: item.grade, missed: true, lastAt: r.closeAt });
    });
    list.sort(function (a, b) { return (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1) || (a.openAt - b.openAt); });
    history.sort(function (a, b) { return b.lastAt - a.lastAt; });
    closed.sort(function (a, b) { return (b.closeAt || b.openAt) - (a.closeAt || a.openAt); });
    /* 5 อันดับแรกของรอบล่าสุด เฉพาะห้องของนักเรียน (ไม่รวมสอบซ่อม เพื่อไม่ให้รู้ว่าใครสอบซ่อม) */
    var top = [], topInfo = null;
    if (s.showNames) {
      var mineR = {}; all.forEach(function (r) { if (!r.sids.length && canSee(r, st)) mineR[r.examId] = r; });
      var rs = (store.listSummary() || []).filter(function (x) { return mineR[x.examId] && String(x.room) === String(st.room); }), last = null;
      rs.forEach(function (x) { if (!last || x.lastAt > last.lastAt) last = x; });
      if (last) {
        topInfo = { chapter: (findSet(sets, last.setId) || {}).chapter || '', rooms: [st.room] };
        top = rankRows(rs.filter(function (x) { return x.examId === last.examId; })).slice(0, 5).map(function (x) { return { rank: x.rank, name: String(x.name || '').split(' ')[0], room: x.room, score: x.score, full: x.full, timeMs: x.timeMs }; });
      }
    }
    var g = gradeOf(st.room), pr = (store.listPractice() || []).filter(function (x) { return String(x.sid) === String(st.sid); }), pc = {};
    pr.forEach(function (x) { var c = pc[x.setId] || (pc[x.setId] = { n: 0, best: 0, total: 0 }); c.n++; if (x.correct / x.total > c.best / (c.total || 1) || !c.total) { c.best = x.correct; c.total = x.total; } });
    var practice = sets.filter(function (x) { return (!g || x.grade === g) && (x.engine !== 'bank' || x.practice); }).map(function (x) { var c = pc[x.id] || { n: 0 }; return { setId: x.id, grade: x.grade, chapter: x.chapter, title: x.title, count: c.n, best: c.n ? c.best + '/' + c.total : '' }; });
    return { ok: true, student: pubStudent(st), grade: g, rounds: list, closed: closed.slice(0, 6), top: top, topInfo: topInfo, history: history, practice: practice, passMark: s.passMark, serverNow: now };
  }

  /* หน้าแรก: ชั้นที่ครูสอน + สถานะสอบของแต่ละชั้น (ไม่ต้องเข้าระบบ ไม่มีข้อมูลรายบุคคล) */
  function gradesInfo(store, s, now) {
    var out = [], idx = {}, all = rounds(store), sets = allSets(store);
    s.roomList.forEach(function (rm) { var g = gradeOf(rm); if (!g) return; if (!idx[g]) { idx[g] = { grade: g, n: +g.replace(/\D/g, ''), rooms: [], live: [], next: null, sets: 0 }; out.push(idx[g]); } idx[g].rooms.push(rm); });
    all.forEach(function (r) {
      if (r.sids && r.sids.length) return;
      var set = findSet(sets, r.setId) || {}, stt = state(r, now);
      out.forEach(function (g) {
        var rms = r.rooms.length ? r.rooms.filter(function (x) { return gradeOf(x) === g.grade; }) : (set.grade === g.grade ? g.rooms.slice() : []);
        if (!rms.length) return;
        if (stt === 'open') g.live.push({ rooms: rms, chapter: set.chapter || '', closeAt: r.status === 'scheduled' ? r.closeAt : 0 });
        else if (stt === 'upcoming' && (!g.next || r.openAt < g.next.openAt)) g.next = { rooms: rms, chapter: set.chapter || '', openAt: r.openAt };
      });
    });
    out.forEach(function (g) { g.sets = sets.filter(function (x) { return x.grade === g.grade; }).length; });
    out.sort(function (a, b) { return a.n - b.n; });
    return out;
  }
  /* หน้ารวมของชั้น (สาธารณะ): สถิติ รอบสอบ ชุดฝึก และ 5 อันดับแรกของรอบล่าสุด (ชื่อคำแรกเท่านั้น) */
  function hub(store, s, p, now) {
    var n = +p.grade || 0, gName = 'ม.' + n, info = gradesInfo(store, s, now).filter(function (g) { return g.n === n; })[0];
    if (!info) return err('ไม่พบชั้นนี้');
    var sets = allSets(store).filter(function (x) { return x.grade === gName; }), ids = {};
    sets.forEach(function (x) { ids[x.id] = 1; });
    var sums = (store.listSummary() || []).filter(function (x) { return ids[x.setId]; }), prac = (store.listPractice() || []).filter(function (x) { return ids[x.setId]; });
    var day = now - 864e5, items = [];
    rounds(store).forEach(function (r) {
      if (r.sids && r.sids.length) return;
      var set = findSet(sets, r.setId); if (!set) return;
      var rms = r.rooms.length ? r.rooms.filter(function (x) { return gradeOf(x) === gName; }) : info.rooms.slice(); if (!rms.length) return;
      var stt = state(r, now);
      items.push({ examId: r.examId, setId: r.setId, chapter: set.chapter, title: r.title, rooms: rms, state: stt === 'ended' ? 'closed' : stt, openAt: r.status === 'scheduled' ? r.openAt : (r.created || 0), closeAt: r.status === 'scheduled' ? r.closeAt : 0,
        count: r.count, durationMin: r.durationMin, maxAttempts: r.maxAttempts, startCode: codeOn(s, r), done: sums.filter(function (x) { return x.examId === r.examId; }).length });
    });
    var ord = { open: 0, upcoming: 1, closed: 2 };
    items.sort(function (a, b) { return (ord[a.state] - ord[b.state]) || (a.state === 'upcoming' ? a.openAt - b.openAt : (b.closeAt || b.openAt) - (a.closeAt || a.openAt)); });
    var closedN = 0; items = items.filter(function (x) { return x.state !== 'closed' || ++closedN <= 8; });
    var last = null;
    sums.forEach(function (x) { if (!last || x.lastAt > last.lastAt) last = x; });
    var top = [], topInfo = null;
    if (last && s.showNames) {
      var rr = rounds(store).filter(function (r) { return r.examId === last.examId; })[0], st = rr && findSet(sets, rr.setId);
      topInfo = { chapter: st ? st.chapter : '', rooms: rr ? rr.rooms : [], retake: !!(rr && rr.retakeOf) };
      top = rankRows(sums.filter(function (x) { return x.examId === last.examId; })).slice(0, 5).map(function (x) { return { rank: x.rank, name: String(x.name || '').split(' ')[0], room: x.room, score: x.score, full: x.full, timeMs: x.timeMs }; });
    }
    return { ok: true, grade: info, serverNow: now,
      stats: { sets: sets.length, day: sums.filter(function (x) { return x.lastAt > day; }).length + prac.filter(function (x) { return x.at > day; }).length, total: sums.reduce(function (a, x) { return a + (+x.attempts || 0); }, 0) + prac.length },
      items: p.v >= 2 ? [] : items, practice: sets.filter(function (x) { return x.engine !== 'bank' || x.practice; }).map(function (x) { return { setId: x.id, chapter: x.chapter, title: x.title, count: 10, plays: prac.filter(function (y) { return y.setId === x.id; }).length }; }),
      top: p.v >= 2 ? [] : top, topInfo: p.v >= 2 ? null : topInfo };
  }
  function result(store, s, round, set, att, now) {
    var g = grade(att, s, round, set), list = store.getAttempts(round.examId, att.sid), b = best(list), done = list.filter(function (a) { return a.status === 'done'; });
    var stx = findStudent(store, att.sid) || {}, rv = forStu(round, { sid: att.sid, room: att.room || stx.room, xa: stx.xa });
    var stt = state(rv, now), left = rv.maxAttempts ? Math.max(0, rv.maxAttempts - done.length) : -1;
    var out = { ok: true, done: true, examId: round.examId, setId: set.engine === 'bank' && !set.practice ? '' : set.id, passMark: s.passMark, title: round.title, chapter: set.chapter, no: att.no, score: att.score, full: s.fullScore, correct: att.correct, total: att.total, timeMs: att.timeMs, auto: att.auto || '',
      best: b ? b.score : att.score, bestNo: b ? b.no : att.no, used: done.length, maxAttempts: rv.maxAttempts, left: left, canRetry: stt === 'open' && left !== 0,
      attempts: done.map(function (a) { return { no: a.no, score: a.score, correct: a.correct, total: a.total, timeMs: a.timeMs, at: a.submittedAt }; }) };
    if (s.showAnswers) out.review = g.exam.map(function (q, i) { var an = (att.answers || [])[i] || {}; return { no: q.no, label: q.label, lines: q.lines, options: q.options, answer: q.answer, choice: an.choice, explain: q.explain, img: q.img, sol: q.sol }; });
    return out;
  }
  function needTeacher(s, p) { return String(p.pass) !== String(s.teacherPass); }
  function roundCtx(store, id) { var all = rounds(store), r = findRound(all, id); if (!r) return { e: err('ไม่พบรอบสอบนี้') }; var set = findSet(allSets(store), r.setId); if (!set) return { e: err('ไม่พบชุดข้อสอบของรอบนี้') }; return { r: r, set: set, all: all }; }
  function latestDoing(list) { var d = list.filter(function (a) { return a.status === 'doing'; }); return d[d.length - 1] || null; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ======================= actions ======================= */
  function handle(action, p, store, now) {
    p = p || {}; now = now || Date.now();
    store = withExt(store);
    var s = settings(store), au, c, att, list;
    switch (action) {
      case 'hub': return hub(store, settings(store), p, now);
      case 'config':
        return { ok: true, appTitle: s.appTitle, tagline: s.tagline, rooms: s.roomList, grades: gradesInfo(store, s, now), canRegister: !s.rosterLocked, needJoinCode: !!String(s.joinCode).trim(), fullScore: s.fullScore, serverNow: now };

      case 'register': {
        if (s.rosterLocked) return err('ครูปิดการลงทะเบียนแล้ว ถ้ายังไม่มีชื่อในระบบให้แจ้งครู');
        if (String(s.joinCode).trim() && String(p.joinCode || '').trim().toUpperCase() !== String(s.joinCode).trim().toUpperCase()) return err('รหัสห้องสอบไม่ถูกต้อง');
        var sid = String(p.sid || '').trim(), name = String(p.name || '').trim().replace(/\s+/g, ' '), room = String(p.room || '').trim(), pin = String(p.pin || '').trim();
        if (!/^\d{3,10}$/.test(sid)) return err('เลขประจำตัวต้องเป็นตัวเลข 3–10 หลัก');
        if (name.length < 2 || name.length > 60) return err('กรุณากรอกชื่อ-นามสกุล');
        if (s.roomList.length && s.roomList.indexOf(room) < 0) return err('กรุณาเลือกห้อง');
        if (!/^\d{4}$/.test(pin)) return err('PIN ต้องเป็นตัวเลข 4 หลัก');
        if (findStudent(store, sid)) return err('เลขประจำตัวนี้ลงทะเบียนแล้ว ให้เข้าสู่ระบบด้วย PIN ถ้าไม่ใช่ของคุณให้แจ้งครู');
        var roster = (store.getRoster() || []).slice(), st = { sid: sid, name: name, room: room, pin: pin, self: true, regAt: now };
        roster.push(st); store.saveRoster(roster);
        return home(store, s, st, now);
      }
      case 'login': { au = auth(store, p); if (au.e) return au.e; return home(store, s, au.st, now); }

      case 'start': {
        au = auth(store, p); if (au.e) return au.e;
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        if (!canSee(c.r, au.st)) return err(c.r.sids.length ? 'รอบสอบนี้สำหรับนักเรียนที่มีรายชื่อสอบซ่อมเท่านั้น' : 'รอบสอบนี้สำหรับ' + (c.r.rooms.length ? 'ห้อง ' + c.r.rooms.join(', ') : ' ' + c.r.setGrade) + ' เท่านั้น');
        c.r = forStu(c.r, au.st);
        list = store.getAttempts(c.r.examId, au.st.sid);
        if (sweep(store, s, c.r, c.set, list, now)) list = store.getAttempts(c.r.examId, au.st.sid);
        var stt = state(c.r, now);
        att = latestDoing(list);
        if (!att) {
          if (stt === 'upcoming') return err('รอบสอบนี้ยังไม่เปิด');
          if (stt !== 'open') return err('รอบสอบนี้ปิดแล้ว');
          var used = list.filter(function (a) { return a.status === 'done'; }).length;
          if (c.r.maxAttempts && used >= c.r.maxAttempts) return err('ทำครบ ' + c.r.maxAttempts + ' ครั้งแล้ว', 'maxed');
        }
        if (codeOn(s, c.r) && !codeOk(s, c.r, p.code, now)) return err('รหัสเริ่มสอบไม่ถูกต้องหรือหมดอายุ ดูรหัสล่าสุดบนจอหน้าห้อง', 'code');
        if (!att) {
          var dl = now + (c.r.durationMin ? c.r.durationMin * 60000 : 180 * 60000), capped = false;
          if (c.r.status === 'scheduled' && c.r.closeAt && c.r.closeAt < dl) { dl = c.r.closeAt; capped = true; }
          att = { examId: c.r.examId, sid: au.st.sid, room: String(au.st.room || ''), no: list.length ? Math.max.apply(null, list.map(function (a) { return a.no; })) + 1 : 1, token: token(), startedAt: now, deadline: dl, capped: capped,
            status: 'doing', current: 0, answered: 0, lastSeen: now, answers: [], events: [] };
        } else { att.token = token(); att.lastSeen = now; mergeEvents(att, [{ t: 'resume', at: now }]); }
        store.putAttempt(att);
        return { ok: true, token: att.token, resumed: att.events.length > 0 && att.events.some(function (e) { return e.t === 'resume'; }), no: att.no, maxAttempts: c.r.maxAttempts, capped: !!att.capped,
          student: pubStudent(au.st), round: { examId: c.r.examId, title: c.r.title, count: c.r.count }, set: { chapter: c.set.chapter, formula: c.set.formula },
          questions: QGen.publicExam(QGen.generateExam(c.set, seedOf(c.r, att), c.r.count, { pick: c.r.pick, pool: c.r.pool })), answers: att.answers, current: att.current, deadline: att.deadline, serverNow: now };
      }

      case 'sync': {
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        list = store.getAttempts(c.r.examId, p.sid);
        att = list.filter(function (a) { return a.token === p.token; })[0];
        if (!att) return err('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
        if (att.status === 'done') return { ok: true, status: 'done' };
        att.answers = sanitizeAnswers(p.answers, c.r.count); att.current = +p.current || 0;
        att.answered = att.answers.filter(function (x) { return x.choice >= 0; }).length;
        att.lastSeen = now; if (!p.away) att.awayAt = 0; else if (!att.away || !att.awayAt) att.awayAt = now; att.away = !!p.away; mergeEvents(att, p.events);
        store.putAttempt(att);
        return { ok: true, status: state(forStu(c.r, { sid: att.sid, room: att.room || (findStudent(store, att.sid) || {}).room }), now) === 'open' ? 'doing' : 'closed', deadline: att.deadline, serverNow: now };
      }

      case 'submit': {
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        att = store.getAttempts(c.r.examId, p.sid).filter(function (a) { return a.token === p.token; })[0];
        if (!att) return err('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
        var fin = +p.finishedAt || 0;
        if (att.status !== 'done') { att.answers = sanitizeAnswers(p.answers, c.r.count); mergeEvents(att, p.events); finalize(store, s, c.r, c.set, att, fin && fin < now - 10000 ? Math.max(att.startedAt, Math.min(fin, att.deadline)) : now, p.auto ? (now >= att.deadline - 1500 ? 'หมดเวลา' : 'ปิดรอบสอบ') : (fin && now - fin > 10000 ? 'ส่งเมื่อเน็ตกลับมา' : '')); }
        else if (att.auto && !att.regraded && p.answers && fin && fin <= att.deadline + 30000) {
          /* ระบบส่งให้อัตโนมัติไปก่อนเพราะเน็ตหลุด แต่นักเรียนทำเสร็จทันเวลา → ใช้คำตอบล่าสุดจากเครื่อง */
          att.answers = sanitizeAnswers(p.answers, c.r.count); mergeEvents(att, p.events); att.regraded = true;
          finalize(store, s, c.r, c.set, att, Math.max(att.startedAt, Math.min(fin, att.deadline)), 'ส่งเมื่อเน็ตกลับมา');
        }
        return result(store, s, c.r, c.set, att, now);
      }

      case 'result': {
        au = auth(store, p); if (au.e) return au.e;
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        list = store.getAttempts(c.r.examId, au.st.sid);
        if (sweep(store, s, c.r, c.set, list, now)) list = store.getAttempts(c.r.examId, au.st.sid);
        att = p.no ? list.filter(function (a) { return a.no === +p.no && a.status === 'done'; })[0] : null;
        if (!att) { var dn = list.filter(function (a) { return a.status === 'done'; }); att = dn[dn.length - 1]; }
        if (!att) return err('ยังไม่มีผลสอบ');
        return result(store, s, c.r, c.set, att, now);
      }

      case 'board': {
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        var summ = store.listSummary() || [], me0 = findStudent(store, p.sid) || {};
        var rows = p.scope === 'set' ? bestPerSid(summ.filter(function (x) { return x.setId === c.r.setId; })) : summ.filter(function (x) { return x.examId === c.r.examId; });
        var ranked = rankRows(rows), me = null;
        ranked.forEach(function (x) { if (String(x.sid) === String(p.sid)) me = x; });
        var doingN = store.listAttempts(c.r.examId).filter(function (a) { return a.status === 'doing'; }).length;
        return { ok: true, scope: p.scope === 'set' ? 'set' : 'round', room: me0.room || '', done: ranked.length, doing: doingN, me: me ? { rank: me.rank } : null,
          top: ranked.slice(0, 10).map(function (x) { return { rank: x.rank, name: s.showNames ? x.name : ('นักเรียน …' + String(x.sid).slice(-2)), room: x.room, score: x.score, full: s.fullScore, timeMs: x.timeMs, me: String(x.sid) === String(p.sid) }; }) };
      }

      /* ================= ฝั่งครู ================= */
      case 'teacher': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        if (!s.codeSecret) { var cs0 = store.getSettings() || {}; cs0.codeSecret = token(); store.saveSettings(cs0); s = settings(store); }
        var all = rounds(store), sets = allSets(store);
        var withSt = all.map(function (r) { return withState(r, now); });
        var openNow = withSt.filter(function (r) { return r.state === 'open'; }).sort(function (a, b) { return (a.closeAt || 9e15) - (b.closeAt || 9e15); });
        var upcoming = withSt.filter(function (r) { return r.state === 'upcoming'; }).sort(function (a, b) { return a.openAt - b.openAt; });
        var cur = openNow[0] || null, nxt = upcoming[0] || null;
        var sel = (p.examId && findRound(withSt, p.examId)) || cur || nxt || withSt.slice().sort(function (a, b) { return b.created - a.created; })[0] || null;
        var out = { ok: true, settings: pubSettings(s), sets: sets.map(setMeta), rounds: withSt, current: cur ? cur.examId : '', next: nxt ? nxt.examId : '', round: sel, serverNow: now, rosterCount: (store.getRoster() || []).length, rows: [], board: [], itemStats: [], medianMs: 0 };
        if (!sel) return out;
        var main = sel, build = function (sel) {
        var set = findSet(sets, sel.setId);
        var atts = store.listAttempts(sel.examId);
        if (set && sweep(store, s, sel, set, atts, now)) atts = store.listAttempts(sel.examId);
        var bySid = {}; atts.forEach(function (a) { (bySid[a.sid] = bySid[a.sid] || []).push(a); });
        var summRows = (store.listSummary() || []).filter(function (x) { return x.examId === sel.examId; }), sumBy = {};
        summRows.forEach(function (x) { sumBy[x.sid] = x; });
        var times = summRows.map(function (x) { return x.timeMs; }).sort(function (a, b) { return a - b; }), median = times.length ? times[Math.floor(times.length / 2)] : 0;
        if (sel === main) out.medianMs = median;
        var rowsX = (store.getRoster() || []).filter(function (x) { return canSee(sel, x); }).map(function (stu) {
          var my = (bySid[stu.sid] || []).sort(function (a, b) { return a.no - b.no; }), dn = my.filter(function (a) { return a.status === 'done'; }), doing = latestDoing(my), sm = sumBy[stu.sid];
          var row = { sid: stu.sid, name: stu.name, room: stu.room, self: !!stu.self, status: doing ? 'doing' : dn.length ? 'done' : 'none', used: dn.length };
          if (doing) { row.cur = { no: doing.no, answered: doing.answered || 0, away: !!doing.away, awayFor: doing.away && doing.awayAt ? now - doing.awayAt : 0, seenAgo: now - doing.lastSeen, ext: doing.extMin || 0, online: now - doing.lastSeen < 45000, deadline: doing.deadline, aways: (doing.events || []).filter(function (e) { return e.t === 'away' && e.ms >= 2000; }).length }; }
          if (sm) {
            var worst = dn.slice().sort(function (a, b) { return (+b.risk || 0) - (+a.risk || 0); })[0] || {};
            row.best = { score: sm.score, raw: sm.raw, rawMax: sm.rawMax, correct: sm.correct, total: sm.total, timeMs: sm.timeMs, no: sm.bestNo };
            row.risk = sm.maxRisk; row.flags = (worst.flags || []).slice(); row.riskNo = worst.no;
            if (median && times.length >= 5 && sm.timeMs < median * 0.35) { row.flags.push({ code: 'tooFast', pts: 10, text: 'ใช้เวลาน้อยกว่า 35% ของค่ามัธยฐานรอบนี้' }); row.risk = Math.min(100, row.risk + 10); }
            row.riskLevel = riskLevel(row.risk);
          }
          return row;
        });
        return { set: set, atts: atts, summRows: summRows, rows: rowsX };
        };
        var X = build(main), set = X.set, atts = X.atts, summRows = X.summRows;
        out.rows = X.rows;
        /* หน้าคุมสอบบนมือถือ: ทุกรอบที่เปิดอยู่ในครั้งเดียว */
        if (p.all) out.open = openNow.map(function (r) { return { examId: r.examId, rows: r.examId === main.examId ? null : build(r).rows }; });
        out.board = rankRows(summRows.slice());
        out.itemStats = itemStats(s, sel, set, atts);
        return out;
      }

      case 'analysis': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        var rs = p.scope === 'set' ? c.all.filter(function (r) { return r.setId === c.r.setId; }) : [c.r], stats = {}, scores = [];
        rs.forEach(function (r) {
          var at = store.listAttempts(r.examId).filter(function (a) { return a.status === 'done'; });
          itemStats(s, r, c.set, at, stats);
          at.forEach(function (a) { scores.push(a.score); });
        });
        return { ok: true, scope: p.scope === 'set' ? 'set' : 'round', rounds: rs.length, itemStats: Object.keys(stats).sort().map(function (k) { return stats[k]; }), scores: scores, full: s.fullScore };
      }

      case 'detail': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        list = store.getAttempts(c.r.examId, p.sid).sort(function (a, b) { return a.no - b.no; });
        if (!list.length) return err('ยังไม่มีข้อมูล');
        att = (p.no && list.filter(function (a) { return a.no === +p.no; })[0]) || latestDoing(list) || best(list) || list[list.length - 1];
        var g5 = grade(att, s, c.r, c.set);
        return { ok: true, full: s.fullScore, attempts: list.map(function (a) { return { no: a.no, status: a.status, score: a.score, risk: a.risk, riskLevel: a.riskLevel }; }),
          attempt: { no: att.no, status: att.status, timeMs: att.timeMs, score: att.score, raw: att.raw, rawMax: att.rawMax, correct: att.correct, total: att.total, risk: att.risk, riskLevel: att.riskLevel, flags: att.flags || [], events: att.events || [], auto: att.auto || '' },
          questions: g5.exam.map(function (q, i) { var an = (att.answers || [])[i] || {}; return { no: q.no, label: q.label, level: q.level, w: g5.w[q.level], lines: q.lines, options: q.options, answer: q.answer, explain: q.explain, minTime: q.minTime, choice: an.choice, ms: an.ms, changes: an.changes, afterAway: an.afterAway, img: q.img, sol: q.sol, srcNo: q.srcNo }; }) };
      }

      case 'saveRounds': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var cur2 = rounds(store), sets2 = allSets(store), saved = [];
        var inc = p.rounds || [];
        for (var i = 0; i < inc.length; i++) {
          var x = inc[i], ex = x.isNew ? null : findRound(cur2, x.examId);
          if (!x.isNew && !ex) return err('ไม่พบรอบสอบ ' + x.examId);
          var merged = {}; var base = ex || { created: now + i, status: 'scheduled' };
          for (var k in base) merged[k] = base[k];
          ['title', 'setId', 'rooms', 'count', 'durationMin', 'maxAttempts', 'status', 'openAt', 'closeAt', 'startCode', 'revealed', 'sids', 'retakeOf', 'capScore', 'pick', 'pool'].forEach(function (k) { if (x[k] !== undefined) merged[k] = x[k]; });
          var set3 = findSet(sets2, merged.setId); if (!set3) return err('กรุณาเลือกชุดข้อสอบ');
          if (x.isNew) {
            var d = new Date(+merged.openAt || now), stem = (merged.retakeOf ? 'RT-' : '') + (set3.id.replace(/[^A-Za-z0-9]/g, '').slice(0, 10) || 'R') + '-' + ((merged.rooms || [])[0] || 'ALL').replace(/[^0-9A-Za-z]/g, '') + '-' + pad2(d.getMonth() + 1) + pad2(d.getDate());
            var id = String(x.examId || '').trim() || stem, n = 2; while (findRound(cur2, id)) id = stem + '-' + (n++);
            if (!/^[A-Za-z0-9_-]{2,40}$/.test(id)) return err('รหัสรอบสอบใช้ได้เฉพาะภาษาอังกฤษ ตัวเลข - และ _');
            merged.examId = id;
            if (!x.title) merged.title = set3.title + ' · ม.' + ((merged.rooms || []).join(', ') || 'ทุกห้อง');
          } else if (store.listAttempts(ex.examId).length && ((+merged.count !== ex.count) || merged.setId !== ex.setId || JSON.stringify(intList(merged.pick)) !== JSON.stringify(ex.pick) || JSON.stringify(intList(merged.pool)) !== JSON.stringify(ex.pool))) return err('รอบ "' + ex.title + '" มีคนเริ่มสอบแล้ว เปลี่ยนชุดข้อสอบหรือจำนวนข้อไม่ได้');
          /* แก้เวลา/สถานะของรอบเอง → เลิกใช้เวลาปิดรายห้องเดิม · แก้อย่างอื่นโดยเวลาเท่าเดิม (ช่องเวลามีแค่นาที) → คงไว้ */
          if (ex) {
            ['openAt', 'closeAt'].forEach(function (k) { if (x[k] !== undefined && Math.floor(+x[k] / 60000) === Math.floor(ex[k] / 60000)) merged[k] = ex[k]; });
            if (merged.status !== ex.status || +merged.openAt !== ex.openAt || +merged.closeAt !== ex.closeAt) { delete merged.roomOff; delete merged.roomClose; }
          }
          var nr = normRound(merged);
          if (!nr.rooms.length && !nr.sids.length && (x.isNew || x.rooms !== undefined)) return err('รอบ "' + nr.title + '" ต้องเลือกห้องที่สอบอย่างน้อย 1 ห้อง');
          if (nr.status === 'scheduled' && !(nr.openAt && nr.closeAt && nr.closeAt > nr.openAt)) return err('รอบ "' + nr.title + '" เวลาปิดต้องหลังเวลาเปิด');
          cur2 = cur2.filter(function (r) { return r.examId !== nr.examId; }); cur2.push(nr); saved.push(nr);
        }
        cur2.sort(function (a, b) { return (a.openAt || a.created) - (b.openAt || b.created); });
        store.saveRounds(cur2);
        return { ok: true, rounds: saved.map(function (r) { return withState(r, now); }) };
      }

      case 'deleteRound': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var cur3 = rounds(store), r3 = findRound(cur3, p.examId); if (!r3) return err('ไม่พบรอบสอบนี้');
        var n3 = store.listAttempts(r3.examId).length;
        if (n3 && !p.withData) return err('รอบนี้มีผลสอบ ' + n3 + ' รายการ', 'hasData');
        store.dropRound(r3.examId);
        (store.listSummary() || []).filter(function (x) { return x.examId === r3.examId; }).forEach(function (x) { store.deleteSummary(x.examId, x.sid); });
        store.saveRounds(cur3.filter(function (r) { return r.examId !== r3.examId; }));
        return { ok: true };
      }

      case 'gradebook': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var sets4 = allSets(store), rost = (store.getRoster() || []).filter(function (x) { return !p.room || x.room === p.room; });
        var ids = {}; rost.forEach(function (x) { ids[x.sid] = 1; });
        var sm4 = (store.listSummary() || []).filter(function (x) { return ids[x.sid]; }), cols = {}, cell = {};
        sm4.forEach(function (x) {
          cols[x.setId] = 1; var key = x.sid + '|' + x.setId, cc = cell[key];
          if (!cc || +x.raw > +cc.raw || (+x.raw === +cc.raw && x.score > cc.score)) cell[key] = { score: x.score, raw: x.raw, attempts: x.attempts, maxRisk: Math.max(x.maxRisk, cc ? cc.maxRisk : 0), examId: x.examId, retake: !!x.retake };
        });
        (store.listPractice() || []).forEach(function (x) { if (!ids[x.sid]) return; cols[x.setId] = 1; var key = x.sid + '|' + x.setId; var cc = cell[key] || (cell[key] = { score: null }); cc.practice = (cc.practice || 0) + 1; });
        rounds(store).forEach(function (r) { if (rost.some(function (x) { return roomOk(r, x.room); }) && state(r, now) !== 'upcoming') cols[r.setId] = 1; });
        var colList = sets4.filter(function (st4) { return cols[st4.id]; }).map(function (st4) { return { setId: st4.id, grade: st4.grade, chapter: st4.chapter, title: st4.title }; });
        return { ok: true, full: s.fullScore, cols: colList, rows: rost.map(function (x) { var o = { sid: x.sid, name: x.name, room: x.room, cells: {} }; colList.forEach(function (cl) { var v = cell[x.sid + '|' + cl.setId]; if (v) o.cells[cl.setId] = v; }); return o; }), passMark: s.passMark };
      }

      case 'previewSet': case 'saveSet': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var ns; try { ns = QGen.parseSetCode(p.code); } catch (e) { return err(e.message); }
        var v = QGen.validateSet(ns, action === 'saveSet' ? 300 : 150, +p.count || 10);
        if (!v.ok) return err(v.error);
        if (findSet(QGen.BUILTIN.map(QGen.normSet), ns.id)) return err('id "' + ns.id + '" ซ้ำกับชุดในตัวของระบบ ให้เปลี่ยน id');
        if (action === 'previewSet') return { ok: true, set: setMeta(ns), mix: v.mix, sample: QGen.generateExam(ns, 'preview|' + now, +p.count || 10) };
        var custom = store.getSets() || [], used = rounds(store).filter(function (r) { return r.setId === ns.id; }).some(function (r) { return store.listAttempts(r.examId).length; });
        if (used && custom.some(function (x) { return x.id === ns.id; })) return err('ชุด "' + ns.id + '" มีการสอบแล้ว แก้ไขทับไม่ได้ ให้เปลี่ยน id เป็นชุดใหม่');
        custom = custom.filter(function (x) { return x.id !== ns.id; });
        custom.push({ id: ns.id, grade: ns.grade, chapter: ns.chapter, title: ns.title, code: String(p.code).slice(String(p.code).indexOf('{'), String(p.code).lastIndexOf('}') + 1), added: now });
        store.saveSets(custom); setCache = {};
        return { ok: true, set: setMeta(ns) };
      }
      case 'deleteSet': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        if (rounds(store).some(function (r) { return r.setId === p.setId; })) return err('ชุดนี้ถูกใช้ในตารางสอบอยู่ ลบรอบสอบที่ใช้ชุดนี้ก่อน');
        store.saveSets((store.getSets() || []).filter(function (x) { return x.id !== p.setId; })); setCache = {};
        return { ok: true };
      }
      case 'setCode': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var row5 = (store.getSets() || []).filter(function (x) { return x.id === p.setId; })[0];
        if (!row5) return err('ชุดในตัวของระบบไม่มีรหัสให้คัดลอก');
        return { ok: true, code: row5.code };
      }

      /* ---------- โหมดฝึก ---------- */
      case 'practice': {
        au = auth(store, p); if (au.e) return au.e;
        var ps = findSet(allSets(store), p.setId); if (!ps) return err('ไม่พบชุดข้อสอบ');
        var gg = gradeOf(au.st.room); if (gg && ps.grade !== gg) return err('ชุดนี้ไม่ใช่ของชั้นเรียนของคุณ');
        if (ps.engine === 'bank' && !ps.practice) return err('ชุดนี้ใช้สอบเท่านั้น ยังไม่เปิดให้ฝึก');
        var qs = QGen.generateExam(ps, 'P|' + au.st.sid + '|' + now, Math.max(3, Math.min(20, +p.count || 10)));
        return { ok: true, set: setMeta(ps), questions: qs, serverNow: now };
      }
      case 'practiceDone': {
        au = auth(store, p); if (au.e) return au.e;
        var tot = Math.max(1, Math.min(40, +p.total || 0)), cor = Math.max(0, Math.min(tot, +p.correct || 0));
        store.addPractice({ at: now, sid: au.st.sid, name: au.st.name, room: au.st.room, setId: String(p.setId), correct: cor, total: tot, ms: Math.max(0, Math.min(36e5, +p.ms || 0)) });
        return { ok: true, count: (store.listPractice() || []).filter(function (x) { return String(x.sid) === String(au.st.sid) && x.setId === String(p.setId); }).length };
      }

      /* ---------- จอโปรเจกเตอร์ ---------- */
      case 'screen': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var R0 = rounds(store).map(function (r) { return withState(r, now); });
        var cur0 = R0.filter(function (r) { return r.state === 'open'; }).sort(function (a, b) { return (a.closeAt || 9e15) - (b.closeAt || 9e15); })[0];
        var nx0 = R0.filter(function (r) { return r.state === 'upcoming'; }).sort(function (a, b) { return a.openAt - b.openAt; })[0];
        var r0 = (p.examId && findRound(R0, p.examId)) || cur0 || null;
        var outS = { ok: true, serverNow: now, next: nx0 ? { examId: nx0.examId, rooms: nx0.rooms, openAt: nx0.openAt, title: nx0.title } : null, round: r0 };
        if (!r0) return outS;
        var set0 = findSet(allSets(store), r0.setId), at0 = store.listAttempts(r0.examId);
        if (set0 && sweep(store, s, r0, set0, at0, now)) at0 = store.listAttempts(r0.examId);
        var by0 = {}; at0.forEach(function (a) { (by0[a.sid] = by0[a.sid] || []).push(a); });
        outS.chapter = set0 ? set0.chapter : ''; outS.grade = set0 ? set0.grade : '';
        if (codeOn(s, r0) && r0.state === 'open') { var w0 = codeSlot(s, now); outS.code = codeAt(s, r0.examId, w0); outS.codeWin = codeWin(s); outS.codeLeft = s.codeMin > 0 ? (w0 + 1) * codeWin(s) - now : 0; }
        outS.tiles = (store.getRoster() || []).filter(function (x) { return canSee(r0, x); }).map(function (x) {
          var my = by0[x.sid] || [], dg = latestDoing(my), dn = my.some(function (a) { return a.status === 'done'; });
          return { name: x.name, sid: x.sid, status: dg ? 'doing' : dn ? 'done' : 'none', answered: dg ? (dg.answered || 0) : (dn ? r0.count : 0) };
        }).sort(function (a, b) { return a.sid < b.sid ? -1 : 1; });
        outS.count = r0.count;
        outS.reveal = r0.revealed || r0.state === 'ended' || r0.state === 'closed';
        if (outS.reveal) outS.top = rankRows((store.listSummary() || []).filter(function (x) { return x.examId === r0.examId; })).slice(0, 10).map(function (x) { return { rank: x.rank, name: s.showNames ? x.name : ('นักเรียน …' + String(x.sid).slice(-2)), score: x.score, full: s.fullScore, timeMs: x.timeMs }; });
        return outS;
      }

      /* ---------- รายงานหลังสอบ + สอบซ่อม ---------- */
      case 'report': case 'makeRetake': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        c = roundCtx(store, p.examId); if (c.e) return c.e;
        var pm = p.passMark == null || p.passMark === '' ? s.passMark : +p.passMark;
        var rsR = p.scope === 'set' ? c.all.filter(function (r) { return r.setId === c.r.setId && !r.retakeOf; }) : [c.r];
        var exIds = {}; rsR.forEach(function (r) { exIds[r.examId] = 1; });
        var rost = (store.getRoster() || []).filter(function (x) { return rsR.some(function (r) { return canSee(r, x); }); });
        var bests = {}; bestPerSid((store.listSummary() || []).filter(function (x) { return exIds[x.examId]; })).forEach(function (x) { bests[x.sid] = x; });
        var ended = rsR.every(function (r) { var stt = state(r, now); return stt === 'ended' || stt === 'closed'; });
        var below = [], missed = [], riskL = [], scores = [];
        rost.forEach(function (x) {
          var b = bests[x.sid];
          if (!b) { missed.push({ sid: x.sid, name: x.name, room: x.room }); return; }
          scores.push(b.score);
          if (b.score < pm) below.push({ sid: x.sid, name: x.name, room: x.room, score: b.score });
          if (b.maxRisk >= 20) riskL.push({ sid: x.sid, name: x.name, room: x.room, score: b.score, risk: b.maxRisk, level: b.riskLevel });
        });
        if (action === 'makeRetake') {
          var sidsR = below.map(function (x) { return x.sid; }).concat(p.includeMissed ? missed.map(function (x) { return x.sid; }) : []);
          if (!sidsR.length) return err('ไม่มีนักเรียนที่ต้องสอบซ่อมตามเกณฑ์นี้');
          var roomsR = []; rost.forEach(function (x) { if (sidsR.indexOf(x.sid) >= 0 && roomsR.indexOf(x.room) < 0) roomsR.push(x.room); });
          var mr = handle('saveRounds', { pass: p.pass, rounds: [{ isNew: true, setId: c.r.setId, rooms: roomsR, sids: sidsR, retakeOf: c.r.examId, capScore: p.cap === 'pass' ? pm : 0,
            title: 'สอบซ่อม · ' + c.set.chapter + ' · ม.' + roomsR.join(', ม.'), status: 'scheduled', openAt: +p.openAt, closeAt: +p.closeAt, count: c.r.count, pick: c.r.pick, pool: c.r.pool,
            durationMin: p.durationMin == null ? c.r.durationMin : +p.durationMin, maxAttempts: p.maxAttempts == null ? 1 : +p.maxAttempts, startCode: !!p.startCode }] }, store, now);
          if (!mr.ok) return mr;
          return { ok: true, round: mr.rounds[0], count: sidsR.length };
        }
        var statsR = {}; rsR.forEach(function (r) { itemStats(s, r, c.set, store.listAttempts(r.examId), statsR); });
        var hist = []; for (var hi = 0; hi <= s.fullScore; hi++) hist.push(0); scores.forEach(function (v) { hist[Math.max(0, Math.min(s.fullScore, v))]++; });
        var sum0 = scores.reduce(function (a, b) { return a + b; }, 0);
        return { ok: true, scope: p.scope === 'set' ? 'set' : 'round', title: c.r.title, chapter: c.set.chapter, grade: c.set.grade, rooms: rsR.map(function (r) { return r.rooms.join(', '); }).join(' · '),
          dates: rsR.map(function (r) { return r.openAt; }).filter(Boolean), ended: ended, full: s.fullScore, passMark: pm,
          n: rost.length, done: scores.length, avg: scores.length ? Math.round(sum0 / scores.length * 100) / 100 : null, max: scores.length ? Math.max.apply(null, scores) : null, min: scores.length ? Math.min.apply(null, scores) : null,
          passPct: scores.length ? Math.round(scores.filter(function (v) { return v >= pm; }).length / scores.length * 100) : null,
          hist: hist, itemStats: Object.keys(statsR).sort().map(function (k) { return statsR[k]; }), below: below.sort(function (a, b) { return a.score - b.score; }), missed: missed, risk: riskL.sort(function (a, b) { return b.risk - a.risk; }) };
      }

      case 'saveSettings': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var cs = store.getSettings() || {}, ii = p.settings || {};
        Object.keys(DEFAULTS).forEach(function (k) { if (ii[k] !== undefined) cs[k] = ii[k]; });
        if (cs.weights && !/^\s*\d+(\.\d+)?\s*,\s*\d+(\.\d+)?\s*,\s*\d+(\.\d+)?\s*$/.test(String(cs.weights))) return err('น้ำหนักต้องเป็นตัวเลข 3 ค่า เช่น 1,2,3');
        if (cs.teacherPass !== undefined && !String(cs.teacherPass).trim()) return err('รหัสครูต้องไม่ว่าง');
        store.saveSettings(cs);
        return { ok: true, settings: pubSettings(settings(store)) };
      }
      case 'saveRoster': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var old = {}; (store.getRoster() || []).forEach(function (r) { old[r.sid] = r; });
        var seen = {}, list2 = [];
        (p.roster || []).forEach(function (r) {
          var id2 = String(r && r.sid || '').trim(); if (!id2 || seen[id2]) return; seen[id2] = 1;
          var o = old[id2] || {};
          list2.push({ sid: id2, name: String(r.name || '').trim(), room: String(r.room || '').trim(), pin: String(r.pin || '').trim() || String(1000 + Math.floor(Math.random() * 9000)), self: !!o.self, regAt: o.regAt || '' });
        });
        store.saveRoster(list2);
        return { ok: true, roster: list2 };
      }
      case 'roster': { if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง'); return { ok: true, roster: store.getRoster() || [] }; }
      /* ต่อเวลา: ทั้งห้อง (room) หรือคนเดียว (sid) · undo = id ที่ได้ตอนต่อเวลา */
      case 'extend': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var allX = rounds(store), rx = findRound(allX, p.examId), e0, sign = 1; if (!rx) return err('ไม่พบรอบสอบนี้');
        if (p.undo) { e0 = (rx.ext || []).filter(function (e) { return e.id === String(p.undo); })[0]; if (!e0) return err('ย้อนไม่ได้แล้ว'); sign = -1; rx.ext = rx.ext.filter(function (e) { return e !== e0; }); }
        else {
          e0 = { id: token().slice(0, 10), room: String(p.room || ''), sid: String(p.sid || ''), min: Math.round(+p.min), at: now };
          if (!(e0.min >= 1 && e0.min <= 60)) return err('ต่อเวลาได้ครั้งละ 1–60 นาที');
          if (e0.sid) { var sx = findStudent(store, e0.sid); if (!sx || !canSee(rx, sx)) return err('ไม่พบนักเรียนคนนี้ในรอบสอบ'); e0.room = String(sx.room || ''); }
          else if (!whole(rx) && rx.rooms.length > 1 && rx.rooms.indexOf(e0.room) < 0) return err('เลือกห้องที่จะต่อเวลา');
          if (state(forStu(rx, { sid: e0.sid, room: e0.room || rx.rooms[0] || '' }), now) !== 'open') return err('ปิดสอบไปแล้ว ต่อเวลาไม่ได้');
          rx.ext = (rx.ext || []).concat([e0]);
        }
        if (!e0.sid && rx.status === 'scheduled') {
          var dx = sign * e0.min * 60000;
          if (whole(rx) || rx.rooms.length === 1) rx.closeAt += dx;
          else { rx.roomClose = rx.roomClose || {}; rx.roomClose[e0.room] = (rx.roomClose[e0.room] || rx.closeAt) + dx; if (rx.roomClose[e0.room] === rx.closeAt) delete rx.roomClose[e0.room]; }
        }
        store.saveRounds(allX.map(normRound));
        return { ok: true, id: e0.id, round: withState(normRound(rx), now) };
      }
      /* ปิดเฉพาะห้อง · ปิดครบทุกห้องแล้ว = ปิดทั้งรอบ */
      case 'closeRoom': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        var allC = rounds(store), rc = findRound(allC, p.examId), rmC = String(p.room || ''); if (!rc) return err('ไม่พบรอบสอบนี้');
        if (whole(rc) || rc.rooms.length === 1) rc.status = 'closed';
        else {
          if (rc.rooms.indexOf(rmC) < 0) return err('ไม่พบห้องนี้ในรอบสอบ');
          rc.roomOff = (rc.roomOff || []).filter(function (x) { return x !== rmC; }).concat([rmC]);
          if (rc.roomOff.length === rc.rooms.length) { rc.status = 'closed'; delete rc.roomOff; }
        }
        store.saveRounds(allC.map(normRound));
        return { ok: true, round: withState(normRound(rc), now) };
      }

      case 'reset': {
        if (needTeacher(s, p)) return err('รหัสครูไม่ถูกต้อง');
        store.deleteAttempts(String(p.examId), String(p.sid)); store.deleteSummary(String(p.examId), String(p.sid));
        return { ok: true };
      }
    }
    return err('ไม่รู้จักคำสั่ง ' + action);
  }
  function itemStats(s, round, set, atts, acc) {
    acc = acc || {};
    if (!set) return [];
    atts.filter(function (a) { return a.status === 'done'; }).forEach(function (a) {
      grade(a, s, round, set).detail.forEach(function (d) {
        var t = set.types.filter(function (x) { return x.key === d.type; })[0] || {};
        var k = d.type; if (!acc[k]) acc[k] = { type: k, label: 'แบบ ' + k + ' · ' + (t.label || d.label), level: d.level, w: d.w, n: 0, ok: 0, ms: 0 };
        acc[k].n++; if (d.ok) acc[k].ok++; acc[k].ms += d.ms;
      });
    });
    return Object.keys(acc).sort().map(function (k) { return acc[k]; });
  }
  function pubSettings(s) {
    var o = {}; Object.keys(DEFAULTS).forEach(function (k) { o[k] = s[k]; });
    o.roomList = s.roomList; o.periodList = s.periodList; o.w = s.w; return o;
  }
  function currentCode(store, examId, now) { var sc = settings(store); return codeAt(sc, examId, codeSlot(sc, now || Date.now())); }
  return { handle: handle, computeRisk: computeRisk, DEFAULTS: DEFAULTS, state: state, currentCode: currentCode };
})();

export { QGen, Core };
