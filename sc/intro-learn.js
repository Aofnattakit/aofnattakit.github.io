/* อินโทรของ BJ1 Smart Learn: "โยนหมวก" (ของ SmartApps อยู่ที่ sc/intro.js)
   วิธีใช้: <script src="../sc/intro-learn.js"></script><script>SLIntro({a:"BJ1 Smart",b:"Learn",sub:"...",key:"go"})</script>  วางต้น <body>
   เล่นครั้งเดียวต่อการเปิดแอป (sessionStorage) · แตะเพื่อข้าม · เครื่องที่ตั้งลดการเคลื่อนไหว = ภาพนิ่งสั้น ๆ */
(function () {
  var CSS =
    '#slin{position:fixed;inset:0;z-index:999;background:#d94a07;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent;display:grid;place-items:center}' +
    '#slin .fl{position:absolute;left:50%;top:50%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;border-radius:50%;background:radial-gradient(circle,#fd8420 0,#f66c12 26%,#ec580b 55%,#e04c08 74%);transform:scale(0)}' +
    '#slin .st{position:relative;display:flex;flex-direction:column;align-items:center;--s:clamp(150px,46vmin,250px)}' +
    '#slin .cp{width:var(--s);height:calc(var(--s)*.8);transform:translateY(80vh) rotate(-70deg);position:relative;z-index:1}' +
    '#slin svg{width:100%;height:100%;overflow:visible;display:block}' +
    '#slin .ts{transform-box:view-box;transform-origin:384px 222px}' +
    '#slin .sh{width:calc(var(--s)*.5);height:calc(var(--s)*.07);border-radius:50%;background:#7a2604;opacity:0;transform:scale(.3);margin-top:calc(var(--s)*.02)}' +
    '#slin .sp{position:absolute;width:calc(var(--s)*.2);height:calc(var(--s)*.2);opacity:0;transform:scale(0) rotate(-60deg)}' +
    '#slin .s1{left:calc(50% + var(--s)*.4);top:calc(var(--s)*-.1)}#slin .s2{left:calc(50% - var(--s)*.6);top:calc(var(--s)*.1);width:calc(var(--s)*.11);height:calc(var(--s)*.11)}#slin .s3{left:calc(50% + var(--s)*.55);top:calc(var(--s)*.42);width:calc(var(--s)*.09);height:calc(var(--s)*.09)}' +
    '#slin .wd{margin-top:22px;text-align:center;opacity:0;transform:translateY(26px);padding:0 20px}' +
    '#slin .w1{font:700 clamp(30px,9vmin,54px)/1.12 Kanit,"IBM Plex Sans Thai",sans-serif;color:#fff}#slin .w1 span{color:#431300}' +
    '#slin .w2{font:600 clamp(14px,3.6vmin,19px)/1.5 "IBM Plex Sans Thai",sans-serif;color:#431300;margin-top:4px}' +
    '#slin .sk{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;font:500 13px "IBM Plex Sans Thai",sans-serif;color:#fff;opacity:0}' +
    '#slin.go .fl{animation:slFl .7s cubic-bezier(.2,.7,.2,1) forwards}' +
    '#slin.go .cp{animation:slUp .52s cubic-bezier(.16,.75,.4,1) .12s forwards,slDn .42s cubic-bezier(.55,0,.8,.5) .64s forwards,slSq .34s ease-out 1.06s forwards}' +
    '#slin.go .ts{animation:slFly .94s linear .12s both,slSw 1s ease-in-out 1.06s forwards}' +
    '#slin.go .sh{animation:slSh .42s ease-in .64s forwards}' +
    '#slin.go .sp{animation:slSp .5s cubic-bezier(.3,1.7,.5,1) 1.18s forwards}#slin.go .s2{animation-delay:1.3s}#slin.go .s3{animation-delay:1.4s}' +
    '#slin.go .wd{animation:slWd .45s cubic-bezier(.2,.8,.2,1) 1.16s forwards}#slin.go .sk{animation:slFi .3s .8s forwards}' +
    '#slin.out{animation:slOut .4s ease-in forwards;pointer-events:none}' +
    '@keyframes slFl{to{transform:scale(1)}}' +
    '@keyframes slUp{to{transform:translateY(-24vh) rotate(16deg)}}' +
    '@keyframes slDn{from{transform:translateY(-24vh) rotate(16deg)}to{transform:none}}' +
    '@keyframes slSq{from{transform:none}35%{transform:translateY(5%) scale(1.07,.9)}70%{transform:translateY(-3%) scale(.98,1.03)}to{transform:none}}' +
    '@keyframes slFly{0%{transform:rotate(-30deg)}50%{transform:rotate(28deg)}100%{transform:rotate(-34deg)}}' +
    '@keyframes slSw{0%{transform:rotate(-34deg)}25%{transform:rotate(26deg)}50%{transform:rotate(-15deg)}75%{transform:rotate(7deg)}100%{transform:none}}' +
    '@keyframes slSh{to{opacity:.28;transform:none}}@keyframes slSp{to{opacity:1;transform:none}}@keyframes slWd{to{opacity:1;transform:none}}@keyframes slFi{to{opacity:1}}' +
    '@keyframes slOut{to{opacity:0;transform:scale(1.06);visibility:hidden}}' +
    '@media (prefers-reduced-motion:reduce){#slin *{animation:none!important;transform:none!important;opacity:1!important}#slin .sh{opacity:.28!important}#slin.out{animation:slFo .25s forwards!important}@keyframes slFo{to{opacity:0;visibility:hidden}}}';
  var STAR = '<svg viewBox="0 0 64 64"><path fill="#fff" d="M32 0C37 22 42 27 64 32C42 37 37 42 32 64C27 42 22 37 0 32C22 27 27 22 32 0Z"/></svg>';
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  window.SLIntro = function (o) {
    o = o || {};
    var key = 'kruaof.intro.' + (o.key || 'go');
    if (!o.again) { try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) {} }
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var el = document.createElement('div'); el.id = 'slin'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="fl"></div><div class="st"><div class="cp"><svg viewBox="72 96 368 272"><path d="M168 222v72c0 30 40 54 88 54s88-24 88-54v-72z" fill="#ffe3c7"/><path d="M256 116L92 196l164 80 164-80z" fill="#fff"/>' +
      '<path d="M256 196l128 26" fill="none" stroke="#7a2604" stroke-width="14" stroke-linecap="round"/><g class="ts"><path d="M384 222v78" fill="none" stroke="#7a2604" stroke-width="14" stroke-linecap="round"/><circle cx="384" cy="318" r="19" fill="#7a2604"/></g></svg></div>' +
      '<div class="sh"></div><div class="sp s1">' + STAR + '</div><div class="sp s2">' + STAR + '</div><div class="sp s3">' + STAR + '</div>' +
      '<div class="wd"><div class="w1">' + esc(o.a) + (o.b ? ' <span>' + esc(o.b) + '</span>' : '') + '</div>' + (o.sub ? '<div class="w2">' + esc(o.sub) + '</div>' : '') + '</div></div><div class="sk">แตะเพื่อข้าม</div>';
    (document.body || document.documentElement).appendChild(el);
    void el.offsetWidth; el.className = 'go';
    var done = false, t;
    function end() { if (done) return; done = true; clearTimeout(t); el.className = 'go out'; setTimeout(function () { el.remove(); st.remove(); if (o.onEnd) o.onEnd(); }, 420); }
    var reduce = false; try { reduce = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) {}
    t = setTimeout(end, reduce ? 800 : 2250);
    el.addEventListener('click', end);
  };
})();
