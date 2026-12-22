/* ProofQuiz · หาตำแหน่งเริ่มของแต่ละข้อในหน้า PDF ที่สแกนมา (ใช้ในหน้าครู "เพิ่มจาก PDF")
   รับภาพขาวดำย่อ (gray 0–255, กว้างราว 400–600 px) คืนค่าเป็นสัดส่วนของหน้า (0–1)
   หลักการ: เลขข้อ "12." อยู่ชิดซ้ายสุดของเนื้อหา และมีที่ว่างเหนือขึ้นไปทั้งแถว */
(function (root) {
  function detect(g, W, H, opt) {
    opt = opt || {};
    var TH = opt.threshold || 150, x0 = Math.round(W * 0.015), x1 = Math.round(W * 0.985), y0 = Math.round(H * 0.008), y1 = Math.round(H * 0.992);
    var ink = function (x, y) { return g[y * W + x] < TH; };
    var rowCnt = new Int32Array(H), first = new Int32Array(H).fill(-1), last = new Int32Array(H).fill(-1), colCnt = new Int32Array(W);
    for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) if (ink(x, y)) { rowCnt[y]++; colCnt[x]++; if (first[y] < 0) first[y] = x; last[y] = x; }
    /* ตัดเส้นขอบ/คราบสแกนแนวตั้ง: คอลัมน์ที่มีหมึกเกือบทั้งหน้าแต่บางมาก */
    var rowsWith = [];
    for (y = y0; y < y1; y++) if (rowCnt[y] > 0) rowsWith.push(y);
    if (!rowsWith.length) return { tops: [], end: 1, left: 0, right: 1 };
    var firsts = rowsWith.map(function (y) { return first[y]; }).sort(function (a, b) { return a - b; });
    var lasts = rowsWith.map(function (y) { return last[y]; }).sort(function (a, b) { return a - b; });
    var xL = firsts[Math.floor(firsts.length * 0.03)], xR = lasts[Math.floor(lasts.length * 0.98)];
    var sA = Math.max(x0, xL - Math.round(W * 0.012)), sB = xL + Math.round(W * (opt.strip || 0.06));
    /* แถบหมึกในช่องเลขข้อ */
    var bands = [], cur = null, gapOk = 1;
    for (y = y0; y < y1; y++) {
      var mn = -1, mx = -1;
      for (x = sA; x <= sB; x++) if (ink(x, y)) { if (mn < 0) mn = x; mx = x; }
      if (mn >= 0) {
        if (cur && y - cur.b <= gapOk + 1) { cur.b = y; cur.mn = Math.min(cur.mn, mn); cur.mx = Math.max(cur.mx, mx); }
        else { cur = { t: y, b: y, mn: mn, mx: mx }; bands.push(cur); }
      }
    }
    /* เหนือเลขข้อในช่องเลขข้อต้องว่าง และเลขข้อทุกข้อเริ่มที่ระยะซ้ายเดียวกัน (ตัวอักษรในรูปมักไม่ตรงแนว) */
    var need = Math.max(3, Math.round(H * (opt.blank || 0.01)));
    var blankAbove = function (t) {
      for (var yy = t - 1; yy >= Math.max(y0, t - need); yy--) for (var xx = sA; xx <= sB; xx++) if (ink(xx, yy)) return false;
      return true;
    };
    /* ความกว้างของ "คำแรก" ในแถบ (เลขข้อ + จุด) ตัดที่ช่องว่างแนวตั้งแรก */
    var tokenEnd = function (b) {
      var gap = Math.max(3, Math.round(W * 0.012)), run = 0;
      for (var xx = b.mn; xx < Math.min(x1, b.mn + Math.round(W * 0.12)); xx++) {
        var has = false; for (var yy = b.t; yy <= b.b && !has; yy++) if (ink(xx, yy)) has = true;
        if (has) run = 0; else if (++run >= gap) return xx - run;
      }
      return b.mn + Math.round(W * 0.12);
    };
    var cand = bands.filter(function (b) {
      var hh = b.b - b.t + 1; b.mx = tokenEnd(b); var wd = b.mx - b.mn + 1;
      b.why = hh < H * 0.004 ? 'short' : hh > H * 0.02 ? 'tall' : wd < W * 0.003 ? 'thin' : wd > W * 0.05 ? 'wide' : !blankAbove(b.t) ? 'above' : '';
      if (opt.debug) opt.debug.push({ y: +(b.t / H).toFixed(3), x: +(b.mn / W).toFixed(3), w: +(wd / W).toFixed(3), h: hh, why: b.why });
      return !b.why;
    });
    /* หัวกระดาษ (เลขหน้า + ชื่อเล่ม) อยู่บนสุดของหน้า แถวเดียวยาวเกือบทั้งหน้า ไม่ใช่ข้อสอบ */
    var topInk = rowsWith[0]; for (var ti = 0; ti < rowsWith.length; ti++) if (rowCnt[rowsWith[ti]] >= 3) { topInk = rowsWith[ti]; break; }
    cand = cand.filter(function (b, i) {
      if (b.t > H * 0.12) return true;
      var span = 0; for (var yy = b.t; yy <= b.b; yy++) span = Math.max(span, last[yy]);
      if ((span - b.mn) < W * 0.4) return true;
      var nx = cand[i + 1];
      return !(b.t - topInk <= H * 0.01 || (nx && nx.t - b.t < H * 0.1));
    });
    var tol = Math.max(2, Math.round(W * 0.007)), best = null, bestN = 0;
    cand.forEach(function (c) { var n = cand.filter(function (d) { return Math.abs(d.mn - c.mn) <= tol; }).length; if (n > bestN) { bestN = n; best = c.mn; } });
    var tops = [], minGap = H * (opt.minGap || 0.05), lastTop = -1e9;
    cand.forEach(function (b) {
      if (Math.abs(b.mn - best) > tol) return;
      if (b.t - lastTop < minGap) return;
      lastTop = b.t;
      tops.push({ y: b.t / H, num: { x0: b.mn / W, x1: (b.mx + 1) / W, y0: b.t / H, y1: (b.b + 1) / H } });
    });
    /* ท้ายหน้า: หมึกแถวสุดท้าย (ตัดเลขหน้า/ท้ายกระดาษที่แยกออกมาเดี่ยว ๆ) */
    var yy2 = y1 - 1;
    while (yy2 > y0 && rowCnt[yy2] === 0) yy2--;
    var end = yy2;
    var bt = end; while (bt > y0 && rowCnt[bt - 1] > 0) bt--;
    var gapTop = bt - 1; while (gapTop > y0 && rowCnt[gapTop] === 0) gapTop--;
    var bw = 0; for (y = bt; y <= end; y++) bw = Math.max(bw, last[y] - first[y]);
    if (tops.length && end - bt < H * 0.02 && bw < W * 0.2 && bt - gapTop > H * 0.025 && gapTop / H > tops[tops.length - 1].y) end = gapTop;
    return { tops: tops, end: Math.min(1, (end + 2) / H), left: Math.max(0, (xL - W * 0.01) / W), right: Math.min(1, (xR + W * 0.012) / W) };
  }
  var api = { detect: detect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PQDetect = api;
})(this);
