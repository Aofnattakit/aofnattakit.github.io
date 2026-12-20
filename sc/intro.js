/* อินโทรโลโก้ก่อนเข้าแอป (ใช้ทั้งหน้าครู /kru และหน้านักเรียน /go)
   วิธีใช้: <script src="../sc/intro.js"></script><script>SCIntro({a:"KruAof",b:"SmartApps",sub:"...",key:"kru"})</script>
   วางไว้ต้น <body> · เล่นครั้งเดียวต่อการเปิดแอป (sessionStorage) · แตะเพื่อข้าม · เคารพ prefers-reduced-motion */
(function () {
  var CSS =
    '#intro{position:fixed;inset:0;z-index:999;background:#0f3b2a;display:grid;place-items:center;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#intro .blob{position:absolute;width:70vmax;height:70vmax;border-radius:50%;background:#1d5a42;top:-38vmax;right:-30vmax;transform:scale(.2);opacity:0}' +
    '#intro .stage{position:relative;display:flex;align-items:center}' +
    '#intro .igrid{display:grid;grid-template-columns:repeat(2,var(--t));gap:calc(var(--t)*.22);--t:clamp(44px,15vmin,78px);flex:none}' +
    '#intro .tl{width:var(--t);height:var(--t);border-radius:calc(var(--t)*.28);display:grid;place-items:center;opacity:0;transform:translateY(-60px) scale(.4)}' +
    '#intro .tl:nth-child(1){background:#1aa596}#intro .tl:nth-child(2){background:#5163d4}#intro .tl:nth-child(3){background:#f2b21b}#intro .tl:nth-child(4){background:#e45b82}' +
    '#intro .dot{width:36%;height:36%;border-radius:50%;background:#fff;transform:scale(0)}' +
    '#intro .word{overflow:hidden;max-width:0;white-space:nowrap}' +
    '#intro .word>div{padding-left:clamp(14px,4vmin,26px);opacity:0;transform:translateX(-20px)}' +
    '#intro .w1{font:700 clamp(30px,9vmin,54px)/1.1 Kanit,sans-serif;color:#fff}#intro .w1 span{color:#f2b21b}' +
    '#intro .w2{font:500 clamp(12px,3.2vmin,17px)/1.4 "IBM Plex Sans Thai",sans-serif;color:#a9cdb8;margin-top:6px;letter-spacing:.04em}' +
    '#intro .skip{position:absolute;bottom:calc(22px + env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;font:12px "IBM Plex Sans Thai",sans-serif;color:#6f9a83;opacity:0;animation:iFi .4s 1s forwards}' +
    '@media (max-width:520px){#intro .stage{flex-direction:column}#intro .word{max-width:none;max-height:0}#intro .word>div{padding:22px 0 0;text-align:center;transform:translateY(14px)}#intro .w1{white-space:normal}}' +
    '#intro.go .blob{animation:iBlob .9s cubic-bezier(.2,.8,.2,1) .1s forwards}' +
    '#intro.go .tl{animation:iDrop .55s cubic-bezier(.3,1.5,.5,1) forwards}' +
    '#intro.go .tl:nth-child(1){animation-delay:.15s}#intro.go .tl:nth-child(2){animation-delay:.27s}#intro.go .tl:nth-child(4){animation-delay:.39s}#intro.go .tl:nth-child(3){animation-delay:.51s}' +
    '#intro.go .dot{animation:iPop .4s cubic-bezier(.3,1.8,.5,1) .95s forwards}' +
    '#intro.go .igrid{animation:iClick .25s ease-in-out .95s}' +
    '#intro.go .word{animation:iOpen .9s cubic-bezier(.2,.8,.2,1) 1.15s forwards}' +
    '#intro.go .word>div{animation:iSlide .5s ease-out 1.3s forwards}' +
    '#intro.out{animation:iOut .5s cubic-bezier(.6,0,.4,1) forwards;pointer-events:none}' +
    '@keyframes iDrop{to{opacity:1;transform:none}}@keyframes iPop{to{transform:scale(1)}}@keyframes iClick{50%{transform:scale(.92)}}' +
    '@keyframes iBlob{to{opacity:1;transform:none}}@keyframes iOpen{to{max-width:80vw}}@keyframes iSlide{to{opacity:1;transform:none}}' +
    '@keyframes iFi{to{opacity:1}}@keyframes iOut{to{opacity:0;transform:scale(1.08);visibility:hidden}}' +
    '@media (max-width:520px){@keyframes iOpen{to{max-height:200px}}}' +
    '@media (prefers-reduced-motion:reduce){#intro *{animation:none!important;opacity:1!important;transform:none!important}#intro .word{max-width:none!important;max-height:none!important}#intro.out{animation:iFo .3s forwards!important}@keyframes iFo{to{opacity:0;visibility:hidden}}}';

  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }

  window.SCIntro = function (o) {
    o = o || {};
    var key = "kruaof.intro." + (o.key || "app");
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch (e) {}
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var el = document.createElement("div");
    el.id = "intro"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="blob"></div><div class="stage">' +
      '<div class="igrid"><div class="tl"><div class="dot"></div></div><div class="tl"></div><div class="tl"></div><div class="tl"></div></div>' +
      '<div class="word"><div><div class="w1">' + esc(o.a) + (o.b ? ' <span>' + esc(o.b) + '</span>' : '') + '</div>' +
      (o.sub ? '<div class="w2">' + esc(o.sub) + '</div>' : '') + '</div></div></div><div class="skip">แตะเพื่อข้าม</div>';
    (document.body || document.documentElement).appendChild(el);
    void el.offsetWidth; el.className = "go";
    var done = false, t;
    function end() {
      if (done) return; done = true; clearTimeout(t); el.className = "go out";
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); st.remove(); }, 550);
    }
    var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion:reduce)").matches; } catch (e) {}
    t = setTimeout(end, reduce ? 900 : 2700);
    el.addEventListener("click", end);
  };
})();
