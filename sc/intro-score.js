/* อินโทรของ BJ1 Smart Score (ของ Smart Learn อยู่ที่ sc/intro-learn.js · SmartApps อยู่ที่ sc/intro.js)
   วิธีใช้: <script src="../sc/intro-score.js"></script><script>SSIntro({key:"score"})</script>  วางต้น <body>
   kind: "scan" = สแกนใบงานแล้วขึ้นเครื่องหมายถูก · "stamp" = ปั๊มตราลงใบงาน
   เล่นครั้งเดียวต่อการเปิดแอป (sessionStorage) · แตะเพื่อข้าม · เครื่องที่ตั้งลดการเคลื่อนไหว = ภาพนิ่งสั้น ๆ */
(function () {
  var CSS =
    '#ssin{position:fixed;inset:0;z-index:99999;background:#0b1f3f;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent;display:grid;place-items:center}' +
    '#ssin .fl{position:absolute;left:50%;top:50%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;border-radius:50%;background:radial-gradient(circle,#2a7fee 0,#1b5fc4 22%,#144793 45%,#0f3268 72%);transform:scale(0)}' +
    '#ssin .st{position:relative;display:flex;flex-direction:column;align-items:center}' +
    '#ssin svg{width:clamp(210px,58vmin,330px);height:clamp(210px,58vmin,330px);overflow:visible;display:block}' +
    '#ssin svg *{transform-box:view-box}' +
    '#ssin .pp,#ssin .bk,#ssin .p2,#ssin .p3,#ssin .sl,#ssin .rg{transform-origin:200px 200px}' +
    '#ssin .ln{transform:scaleX(0);transform-origin:140px 0}' +
    '#ssin .ck{stroke-dasharray:1;stroke-dashoffset:1;opacity:0}' +
    '#ssin .lz,#ssin .bk,#ssin .pp,#ssin .p2,#ssin .p3,#ssin .sl,#ssin .rg,#ssin .sp{opacity:0}' +
    '#ssin .wd{margin-top:6px;text-align:center;opacity:0;transform:translateY(24px);padding:0 20px}' +
    '#ssin .w1{font:700 clamp(30px,9vmin,54px)/1.12 Kanit,"IBM Plex Sans Thai",sans-serif;color:#fff}#ssin .w1 span{color:#ffcf4a}' +
    '#ssin .w2{font:600 clamp(15px,4vmin,21px)/1.5 Kanit,"IBM Plex Sans Thai",sans-serif;color:#d6e8ff;margin-top:4px}#ssin .w2 i{font-style:normal;display:inline-block;margin:0 .18em;opacity:0;transform:translateY(8px)}' +
    '#ssin .sk{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;font:500 13px "IBM Plex Sans Thai",sans-serif;color:#d6e8ff;opacity:0}' +
    '#ssin.go .fl{animation:ssFl .7s cubic-bezier(.2,.7,.2,1) forwards}' +
    /* แบบ scan */
    '#ssin.scan .pp{animation:ssPp .4s cubic-bezier(.2,.9,.3,1.2) .1s forwards}' +
    '#ssin.scan .bk{animation:ssBk .34s cubic-bezier(.2,.9,.3,1.25) .36s forwards,ssPu .3s ease-in-out 1.2s}' +
    '#ssin.scan .lz{animation:ssLz .56s cubic-bezier(.45,.05,.55,.95) .64s forwards}' +
    '#ssin.scan .ln{animation:ssLn .2s ease-out forwards}' +
    '#ssin.scan .l1{animation-delay:.72s}#ssin.scan .l2{animation-delay:.81s}#ssin.scan .l3{animation-delay:.89s}#ssin.scan .l4{animation-delay:.97s}#ssin.scan .l5{animation-delay:1.05s}' +
    '#ssin.scan .ck{animation:ssCk .32s cubic-bezier(.5,0,.2,1) 1.2s forwards}' +
    /* แบบ stamp */
    '#ssin.stamp .ln{transform:none}' +
    '#ssin.stamp .p3{animation:ssP3 .4s cubic-bezier(.2,.9,.3,1.1) .1s forwards}#ssin.stamp .p2{animation:ssP2 .4s cubic-bezier(.2,.9,.3,1.1) .22s forwards}' +
    '#ssin.stamp .pp{animation:ssPd .4s cubic-bezier(.2,.9,.3,1.1) .34s forwards,ssHit .3s ease-out 1.04s forwards}' +
    '#ssin.stamp .sl{animation:ssSl .26s cubic-bezier(.7,0,.9,.6) .8s forwards}' +
    '#ssin.stamp .rg{animation:ssRg .5s ease-out 1.05s forwards}' +
    '#ssin.go .sp{animation:ssSp .5s cubic-bezier(.3,1.7,.5,1) 1.36s forwards}#ssin.go .s2{animation-delay:1.46s}#ssin.go .s3{animation-delay:1.54s}' +
    '#ssin .s1{transform-origin:330px 70px}#ssin .s2{transform-origin:62px 120px}#ssin .s3{transform-origin:346px 300px}' +
    '#ssin.go .wd{animation:ssUp .42s cubic-bezier(.2,.8,.2,1) 1.24s forwards}' +
    '#ssin.go .w2 i{animation:ssUp .26s ease-out 1.42s forwards}#ssin.go .w2 i:nth-child(2){animation-delay:1.54s}#ssin.go .w2 i:nth-child(3){animation-delay:1.66s}' +
    '#ssin.go .sk{animation:ssFi .3s .8s forwards}' +
    '#ssin.out{animation:ssOut .4s ease-in forwards;pointer-events:none}' +
    '@keyframes ssFl{to{transform:scale(1)}}@keyframes ssFi{to{opacity:1}}@keyframes ssUp{to{opacity:1;transform:none}}' +
    '@keyframes ssPp{from{opacity:0;transform:translateY(90px) scale(.8)}to{opacity:1;transform:none}}' +
    '@keyframes ssBk{from{opacity:0;transform:scale(1.5)}to{opacity:1;transform:none}}@keyframes ssPu{50%{transform:scale(1.07)}}' +
    '@keyframes ssLz{0%{opacity:0;transform:none}10%{opacity:1}88%{opacity:1}100%{opacity:0;transform:translateY(228px)}}' +
    '@keyframes ssLn{to{transform:none}}@keyframes ssCk{0%{opacity:1;stroke-dashoffset:1}100%{opacity:1;stroke-dashoffset:0}}' +
    '@keyframes ssP3{from{opacity:0;transform:translateY(-260px)}to{opacity:1;transform:rotate(11deg)}}@keyframes ssP2{from{opacity:0;transform:translateY(-260px)}to{opacity:1;transform:rotate(-8deg)}}' +
    '@keyframes ssPd{from{opacity:0;transform:translateY(-260px)}to{opacity:1;transform:none}}@keyframes ssHit{0%{opacity:1;transform:none}35%{opacity:1;transform:scale(.94)}70%{opacity:1;transform:scale(1.02)}100%{opacity:1;transform:none}}' +
    '@keyframes ssSl{0%{opacity:0;transform:scale(3) rotate(-34deg)}40%{opacity:1}100%{opacity:1;transform:rotate(-10deg)}}' +
    '@keyframes ssRg{0%{opacity:.9;transform:scale(.8)}100%{opacity:0;transform:scale(1.9)}}' +
    '@keyframes ssSp{from{opacity:0;transform:scale(0) rotate(-60deg)}to{opacity:1;transform:none}}' +
    '@keyframes ssOut{to{opacity:0;transform:scale(1.06);visibility:hidden}}' +
    '@media (prefers-reduced-motion:reduce){#ssin *{animation:none!important;transform:none!important;opacity:1!important;stroke-dashoffset:0!important}#ssin .lz,#ssin .rg{opacity:0!important}#ssin.out{animation:ssFo .25s forwards!important}@keyframes ssFo{to{opacity:0;visibility:hidden}}}';
  function lines(c) {
    return [[108, 74], [142, 120], [172, 104], [202, 120], [232, 86]].map(function (l, i) {
      return '<rect class="ln l' + (i + 1) + '" x="140" y="' + (l[0] + 16) + '" width="' + l[1] + '" height="' + (i ? 9 : 14) + '" rx="4.5" fill="' + (i ? c : '#1b5fc4') + '"/>';
    }).join('');
  }
  function sheet(cls, f, inner) { return '<g class="' + cls + '"><rect x="112" y="92" width="176" height="224" rx="16" fill="' + f + '"/>' + (inner || '') + '</g>'; }
  function star(c, x, y, r) { var k = r * .16; return '<path class="sp ' + c + '" fill="#ffe27a" d="M' + x + ' ' + (y - r) + 'Q' + (x + k) + ' ' + (y - k) + ' ' + (x + r) + ' ' + y + 'Q' + (x + k) + ' ' + (y + k) + ' ' + x + ' ' + (y + r) + 'Q' + (x - k) + ' ' + (y + k) + ' ' + (x - r) + ' ' + y + 'Q' + (x - k) + ' ' + (y - k) + ' ' + x + ' ' + (y - r) + 'Z"/>'; }
  var STARS = star('s1', 330, 70, 24) + star('s2', 62, 120, 14) + star('s3', 346, 300, 12);
  var ART = {
    scan: sheet('pp', '#fff', lines('#a9c8f2')) +
      '<g class="bk" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"><path d="M78 118V84a24 24 0 0 1 24-24h34M264 60h34a24 24 0 0 1 24 24v34M322 290v34a24 24 0 0 1-24 24h-34M136 348h-34a24 24 0 0 1-24-24v-34"/></g>' +
      '<g class="lz"><rect x="84" y="66" width="232" height="26" rx="13" fill="#7fd0ff" opacity=".35"/><rect x="84" y="75" width="232" height="8" rx="4" fill="#e6f6ff"/></g>' +
      '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="ck" pathLength="1" d="M138 214l48 48 104-122" stroke="#0b1f3f" stroke-width="52"/><path class="ck" pathLength="1" d="M138 214l48 48 104-122" stroke="#ffc52e" stroke-width="33"/></g>' + STARS,
    stamp: sheet('p3', '#8fbbf3') + sheet('p2', '#c4dcfa') + sheet('pp', '#fff', lines('#c9dcf6')) +
      '<circle class="rg" cx="200" cy="200" r="86" fill="none" stroke="#ffe27a" stroke-width="10"/>' +
      '<g class="sl"><circle cx="200" cy="200" r="84" fill="#0b1f3f"/><circle cx="200" cy="200" r="76" fill="#ffc52e"/><circle cx="200" cy="200" r="62" fill="none" stroke="#0b1f3f" stroke-width="4"/><path d="M168 202l24 24 44-52" fill="none" stroke="#0b1f3f" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/></g>' + STARS
  };
  window.SSIntro = function (o) {
    o = o || {};
    var key = 'kruaof.intro.' + (o.key || 'score'), kind = ART[o.kind] ? o.kind : 'scan';
    if (!o.again) { try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) {} }
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var el = document.createElement('div'); el.id = 'ssin'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="fl"></div><div class="st"><svg viewBox="0 0 400 400">' + ART[kind] + '</svg>' +
      '<div class="wd"><div class="w1">BJ1 Smart <span>Score</span></div><div class="w2"><i>Scan.</i><i>Score.</i><i>Succeed.</i></div></div></div><div class="sk">แตะเพื่อข้าม</div>';
    (document.body || document.documentElement).appendChild(el);
    void el.offsetWidth; el.className = 'go ' + kind;
    var done = false, t;
    function end() { if (done) return; done = true; clearTimeout(t); el.className += ' out'; setTimeout(function () { el.remove(); st.remove(); if (o.onEnd) o.onEnd(); }, 420); }
    var reduce = false; try { reduce = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) {}
    t = setTimeout(end, reduce ? 800 : 2450);
    el.addEventListener('click', end);
  };
})();
