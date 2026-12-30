/* สร้างปุ่มสี่เหลี่ยมจากรายการใน links.js */
window.SC=(function(){
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function tile(x,i){
    const cls="tile c-"+esc(x.color||"forest");
    const inner=t=>`<span class="top"><span class="ico">${esc(x.emoji)}</span>${t}</span><span class="txt"><b>${esc(x.name)}</b><small>${esc(x.hint||x.sub||"")}</small></span>`;
    if(x.soon||!x.url)return `<div class="${cls} soon" style="--i:${i}">${inner('<span class="arr">เร็ว ๆ นี้</span>')}</div>`;
    return `<a class="${cls}${x._pin?' pinned':''}" style="--i:${i}" href="${esc(x.url)}" data-k="${esc(x.url)}">${inner('<span class="arr">'+(x._pin?'★':'↗')+'</span>')}</a>`;
  }
  /* การ์ดใหญ่: แตะที่การ์ด = เปิดระบบ · ปุ่มลัดด้านล่าง = เปิดหน้านั้นเลย (นับการใช้งานรวมกับระบบเดียวกัน) */
  function hero(x){return `<div class="tile hero c-${esc(x.color||"forest")}" style="--i:0"><a class="hero-a" href="${esc(x.url)}" data-k="${esc(x.url)}" aria-label="เปิด ${esc(x.name)}"></a><span class="top"><span class="ico">${esc(x.emoji)}</span><span class="arr">↗</span></span><span class="txt"><b>${esc(x.name)}</b><small>${esc(x.hint||x.sub||"")}</small></span>`+
    `<span class="acts">${(x.acts||[]).map(a=>`<a href="${esc(a.url)}" data-k="${esc(x.url)}"><i>${esc(a.emoji)}</i>${esc(a.name)}</a>`).join("")}</span></div>`;}
  function fill(id,arr){const el=document.getElementById(id);if(el)el.innerHTML=(arr||[]).map((x,i)=>x._hero?hero(x):tile(x,i)).join("");
    const n=document.querySelector(`[data-count="${id}"]`);if(n)n.textContent=(arr||[]).length;}
  function today(){try{return new Date().toLocaleDateString("th-TH",{weekday:"long",day:"numeric",month:"long",year:"numeric"});}catch(e){return "";}}
  /* แถวปัดข้าง: จุดบอกตำแหน่ง + ปุ่มลูกศร (โชว์เมื่อมีปุ่มเกินจอ) */
  function row(id){
    const r=document.getElementById(id);if(!r)return;
    const dots=document.querySelector(`[data-dots="${id}"]`),nav=document.querySelector(`[data-nav="${id}"]`);
    if(dots)dots.innerHTML=[...r.children].map(()=>"<i></i>").join("");
    const upd=()=>{const tiles=[...r.children],rb=r.getBoundingClientRect();let all=true;
      tiles.forEach((t,i)=>{const b=t.getBoundingClientRect();const v=b.left>=rb.left-4&&b.right<=rb.right+4;if(!v)all=false;dots&&dots.children[i]&&dots.children[i].classList.toggle("on",v);});
      dots&&(dots.hidden=all);if(nav){nav.hidden=all;nav.querySelector(".p").disabled=r.scrollLeft<4;nav.querySelector(".n").disabled=r.scrollLeft+r.clientWidth>=r.scrollWidth-4;}};
    if(!r._sc){r._sc=1;r.addEventListener("scroll",()=>requestAnimationFrame(r._upd),{passive:true});addEventListener("resize",()=>r._upd());
      if(nav){const step=()=>r.clientWidth*.8;nav.querySelector(".p").onclick=()=>r.scrollBy({left:-step()});nav.querySelector(".n").onclick=()=>r.scrollBy({left:step()});}}
    r._upd=upd;upd();setTimeout(upd,600);
  }
  /* นับการใช้งาน (เก็บในเครื่องนี้เท่านั้น) */
  const KEY="kruaof.usage";
  function usage(){try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{};}catch(e){return {};}}
  function track(){document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[data-k]");if(!a)return;
    const u=usage(),k=a.dataset.k;u[k]={n:((u[k]&&u[k].n)||0)+1,t:Date.now()};try{localStorage.setItem(KEY,JSON.stringify(u));}catch(e2){}},true);}
  function ago(t){if(!t)return "ยังไม่เคยเปิด";const m=Math.round((Date.now()-t)/60000);
    if(m<1)return "เปิดเมื่อสักครู่";if(m<60)return `เปิดเมื่อ ${m} นาทีที่แล้ว`;const h=Math.round(m/60);if(h<24)return `เปิดเมื่อ ${h} ชั่วโมงที่แล้ว`;
    const d=Math.round(h/24);return d===1?"เปิดเมื่อวาน":`เปิดเมื่อ ${d} วันที่แล้ว`;}
  /* ธีม: dark / light / ไม่ตั้ง = ตามเครื่อง */
  function theme(){let t=null;try{t=localStorage.getItem("kruaof.theme");}catch(e){}
    if(t!=="dark"&&t!=="light")t=matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";return t;}
  function applyTheme(t){document.documentElement.dataset.theme=t;const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==="dark"?"#0b1611":"#0f3b2a";}
  function setTheme(t){try{localStorage.setItem("kruaof.theme",t);}catch(e){}applyTheme(t);}
  applyTheme(theme());
  return{fill,today,esc,row,usage,track,ago,theme,setTheme};
})();
