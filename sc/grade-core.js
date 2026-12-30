/* ไฟล์นี้สร้างอัตโนมัติจาก smartscore/index.html ด้วย tools/build_grade_core.py — ห้ามแก้มือ
   สูตรคิดคะแนน/เกรด/ส่งช้า/จิตพิสัย/การเข้าเรียน ชุดเดียวกับ BJ1 Smart Score ทุกตัวอักษร */
var SLGrade = (function (window, localStorage) {
const defaults={
  students:[], assignments:[], scores:{}, att:{}, sessions:[], log:[], subjects:[],
  settings:{calc:'raw',pPre:25,pMid:20,pPost:25,pFinal:20,pAtt:10,behLate:0.5,late:{mode:'percent',perDay:10,cap:50,fixed:2},riskMissing:2,riskAtt:80,
    cutoffs:[{g:'4',min:80},{g:'3.5',min:75},{g:'3',min:70},{g:'2.5',min:65},{g:'2',min:60},{g:'1.5',min:55},{g:'1',min:50}]}
};
const TYPES=['pre','mid','post','final'];
const TYPE_W={pre:'pPre',mid:'pMid',post:'pPost',final:'pFinal'};
const TYPE_NAME={pre:'เก็บก่อนกลางภาค',mid:'สอบกลางภาค',post:'เก็บหลังกลางภาค',final:'สอบปลายภาค',att:'จิตพิสัย'};
const ST_LABEL={ok:'ส่งแล้ว',late:'ส่งช้า',missing:'ขาดส่ง',excused:'ยกเว้น'};
function clone(o){return JSON.parse(JSON.stringify(o));}
function gradeOf(cls){const m=String(cls||'').match(/^(.*?)[\/\-]/);return m?m[1].trim():String(cls||'').trim();}
function thCompare(a,b){return String(a).localeCompare(String(b),'th',{numeric:true});}
function fmt(n){return (Math.round(n*10)/10).toFixed(1);}
function normType(t){return ({work:'pre','คะแนนเก็บ':'pre'})[t]||t||'pre';}
function normSettings(x){
  const st=Object.assign(clone(defaults.settings),x||{});
  if(!x||x.pPre==null){const w=Number(x&&x.pWork!=null?x.pWork:60),a=Number(x&&x.pAtt!=null?x.pAtt:10);const rest=Math.max(0,w-a);st.pPre=Math.ceil(rest/2);st.pPost=rest-st.pPre;st.pAtt=a;}
  ['pPre','pMid','pPost','pFinal','pAtt'].forEach(k=>st[k]=Math.round(Number(st[k])||0));
  return st;
}
function curSid(){if(window.__cs==null){try{window.__cs=localStorage.getItem('ssv4s_subj')||'';}catch(e){window.__cs='';}}return window.__cs;}
function setCurSid(id){window.__cs=id;try{localStorage.setItem('ssv4s_subj',id);}catch(e){}}
function splitCls(v){return (Array.isArray(v)?v:String(v||'').split(/[,،\n]/)).map(x=>String(x).trim()).filter(Boolean);}
function normSubj(x,i){return {id:String(x.id||('S'+(i+1))),code:String(x.code||''),name:String(x.name||'รายวิชาที่ '+(i+1)),term:String(x.term||''),
  classes:splitCls(x.classes),settings:normSettings(typeof x.settings==='string'?(()=>{try{return JSON.parse(x.settings);}catch(e){return null;}})():x.settings)};}
function inSubj(sub,stu){const L=(sub&&sub.classes)||[];return !L.length||L.includes('ทุกห้อง')||L.includes(stu.cls)||L.includes(stu.grade);}
function subjOf(o){const id=curSid();return o.subjects.find(s=>s.id===id)||o.subjects[0];}
function subjLabel(s){return s?(s.code?s.code+' ':'')+s.name:'';}
function normDB(d){
  d=d||{};const o=Object.assign(clone(defaults),d);
  const A=d.allA||d.assignments||[],S=d.allS||d.students||[],X=d.allSes||d.sessions||[];
  ['assignments','students','sessions','settings'].forEach(k=>delete o[k]);
  let subs=(d.subjects||[]).map(normSubj);
  if(!subs.length)subs=[normSubj({id:'S1',name:'รายวิชาของฉัน',settings:d.settings||null},0)];
  o.subjects=subs;const f=subs[0].id;
  o.allA=A.map(a=>Object.assign({},a,{type:normType(a.type),max:Math.round(Number(a.max))||10,subj:a.subj||f}));
  o.allS=S.slice();o.allSes=X.map(x=>Object.assign({},x,{subj:x.subj||f}));
  Object.defineProperties(o,{
    settings:{get(){return subjOf(o).settings;},set(v){subjOf(o).settings=v;},configurable:true},
    assignments:{get(){const id=subjOf(o).id;return o.allA.filter(a=>a.subj===id);},
      set(v){const id=subjOf(o).id;o.allA=o.allA.filter(a=>a.subj!==id).concat(v);},configurable:true},
    students:{get(){const sb=subjOf(o);return o.allS.filter(x=>inSubj(sb,x));},set(v){o.allS=v;},configurable:true},
    sessions:{get(){const id=subjOf(o).id;return o.allSes.filter(x=>x.subj===id);},set(v){},configurable:true}
  });
  return o;
}
function assignsFor(stu,type){return DB.assignments.filter(a=>(!type||a.type===type)&&(a.scope==='all'||a.scope===stu.cls||a.scope===stu.grade));}
function recOf(sid,aid){const s=DB.scores[sid];let r=s&&s[aid];if(r==null)return null;if(typeof r==='number')r={score:r,st:'ok'};
  if(DB.cpn){const c=!!DB.cpn[sid+'|'+aid];if(c!==!!r.cp){if(c)r.cp=1;else delete r.cp;}}   // คูปองส่งช้าไม่หักคะแนน (บัตรสะสมแต้ม)
  return r;}
function scoreOf(sid,aid){const r=recOf(sid,aid);return r&&r.score!=null?r.score:null;}
function isDone(r){return !!r&&(r.st==='ok'||r.st==='late');}
function dueDate(a){return a.due?new Date(a.due+'T'+(a.dueTime||'23:59')+':59'):null;}
function isPastDue(a){const d=dueDate(a);return !!d&&new Date()>d;}
function daysLeft(a){if(!a.due)return null;const t0=new Date();t0.setHours(0,0,0,0);return Math.round((new Date(a.due+'T00:00')-t0)/864e5);}
function lateDays(a,at){const d=dueDate(a);if(!d||!at)return 0;const s=new Date(String(at).replace(' ','T'));const ms=s-d;return ms>0?Math.ceil(ms/864e5):0;}
function latePct(a,r){
  if(!r||r.st!=='late'||a.latePolicy==='none'||r.cp)return 0;
  const L=DB.settings.late||{};const days=Math.max(1,lateDays(a,r.at));
  if(L.mode==='percent')return Math.min(Number(L.cap)||100,(Number(L.perDay)||0)*days);
  return 0;
}
function effScore(a,r){
  if(!r)return {got:0,counted:true};
  if(r.st==='excused')return {got:0,counted:false};
  if(r.st==='missing')return {got:0,counted:true};
  if(r.score==null)return {got:0,counted:false};
  let sc=Number(r.score)||0;
  if(r.st==='late'&&a.latePolicy!=='none'&&!r.cp){
    const L=DB.settings.late||{};
    if(L.mode==='percent')sc=sc*(1-latePct(a,r)/100);
    else if(L.mode==='fixed')sc=Math.max(0,sc-(Number(L.fixed)||0));
  }
  return {got:Math.round(sc),counted:true};
}
function behavior(stu){
  const b={ok:0,late:0,miss:0,pend:0,n:0,sum:0};const lw=Number(DB.settings.behLate);
  assignsFor(stu).forEach(a=>{
    if(a.type!=='pre'&&a.type!=='post')return;
    const r=recOf(stu.id,a.id);
    if(r&&r.st==='excused')return;
    if(r&&r.st==='ok'){b.ok++;b.n++;b.sum+=1;}
    else if(r&&r.st==='late'){b.late++;b.n++;b.sum+=isNaN(lw)?0.5:lw;}
    else if((r&&r.st==='missing')||(!r&&isPastDue(a))){b.miss++;b.n++;}
    else b.pend++;
  });
  b.ratio=b.n?b.sum/b.n:1;return b;
}
function attStats(stu){
  const marks=(DB.att||{})[stu.id]||{};const c={p:0,l:0,a:0,e:0,n:0};
  (DB.sessions||[]).forEach(x=>{if(x.cls!==stu.cls)return;const m=marks[x.key];if(!m)return;c[m]++;c.n++;});
  const den=c.p+c.l+c.a;c.pct=den?(c.p+c.l*0.5)/den*100:null;return c;
}
function bonusOf(stu){   // คะแนนเสริมที่ครูอนุมัติแล้ว (แลกจากแต้ม) ไม่เกินเพดานของวิชา
  const b=DB.bonus&&DB.bonus[stu.id];const n=b?Number(b[subjOf(DB).id])||0:0;if(n<=0)return 0;
  const c=(DB.settings.pts||{}).bonusCap;return Math.min(n,c==null||c===''?5:Math.max(0,Number(c)||0));
}
function computeGrade(stu){
  const st=DB.settings;const raw=st.calc!=='scale';const parts={};let total=0,wsum=0,sofar=0;
  TYPES.forEach(t=>{
    let got=0,max=0,n=0;const w=Number(st[TYPE_W[t]])||0;
    assignsFor(stu,t).forEach(a=>{const e=effScore(a,recOf(stu.id,a.id));if(!e.counted)return;max+=Number(a.max)||0;got+=e.got;n++;});
    const pts=raw?Math.min(w,got):(max>0?Math.round(got/max*w):0);
    parts[t]={got,max,n,w,pts};total+=pts;wsum+=w;sofar+=raw?Math.min(w,max):(max>0?w:0);
  });
  const b=behavior(stu);const aw=Number(st.pAtt)||0;
  parts.att={w:aw,pts:Math.round(b.ratio*aw),beh:b};total+=parts.att.pts;wsum+=aw;if(b.n)sofar+=aw;
  const bo=bonusOf(stu);parts.bonus={pts:bo};if(bo>0)total=Math.max(total,Math.min(total+bo,wsum));   // คะแนนเสริมจากบัตรสะสมแต้ม รวมแล้วไม่เกินเต็ม
  const pct=wsum>0?total/wsum*100:0;
  let grade='0';
  for(const c of [...st.cutoffs].sort((a,b)=>b.min-a.min)){if(pct>=c.min){grade=c.g;break;}}
  return {parts,beh:b,total,wsum,pct,grade,sofar,raw};
}
function nextGrade(g){
  const cuts=[...DB.settings.cutoffs].sort((a,b)=>a.min-b.min).filter(c=>c.min>g.pct+1e-9);
  if(!cuts.length)return null;const c=cuts[0];return {g:c.g,need:Math.ceil(c.min/100*g.wsum-g.total-1e-9)};
}
function stuView(v){   // มุมนักเรียน: ทุกวิชาจากครูทุกคน
  const s=v.student;const subjects=[],assignments=[],att={},ses={};const scores={};scores[s.code]={};att[s.code]={};const bonus={},cpn={};
  (v.subjects||[]).forEach(x=>{
    if(Number(x.bonus)>0)(bonus[s.code]=bonus[s.code]||{})[x.id]=Number(x.bonus);(x.cp||[]).forEach(aid=>{cpn[s.code+'|'+aid]=1;});
    subjects.push({id:x.id,code:x.code,name:x.name+(x.teacher?' · '+x.teacher:''),term:x.term,classes:[s.cls],settings:x.settings&&Object.keys(x.settings).length?x.settings:null});
    (x.assignments||[]).forEach(a=>assignments.push({id:a.id,title:a.title,type:a.type,max:a.max,scope:a.scope||'all',due:a.due||'',dueTime:a.dueTime||'',latePolicy:a.latePolicy||'',subj:x.id}));
    Object.entries(x.scores||{}).forEach(([aid,r])=>{scores[s.code][aid]={score:r.score==null?null:Number(r.score),st:r.st||'ok',at:r.at?String(r.at).replace('T',' ').slice(0,16):'',note:r.note||''};});
    (x.att||[]).forEach(r=>{const k=[r.date,s.cls,r.period].join('|');att[s.code][k]=r.st;ses[k+'#'+x.id]={key:k,date:r.date,cls:s.cls,period:r.period,subj:x.id};});
  });
  return {students:[{id:s.code,name:s.name,cls:s.cls,grade:gradeOf(s.cls),no:s.no==null?'':String(s.no)}],subjects,assignments,scores,att,sessions:Object.values(ses),bonus,cpn};
}
let DB = normDB(null);
/* view = ผลจาก cr_student_view → คืนข้อมูลพร้อมแสดงผลแยกรายวิชา */
function build(view) {
  const saved = window.__cs;
  DB = normDB(stuView(view));
  const stu = DB.allS[0];
  const out = (view.subjects || []).map(function (raw) {
    window.__cs = String(raw.id);
    const sub = subjOf(DB), g = computeGrade(stu), all = assignsFor(stu);
    const items = all.map(function (a) {
      const r = recOf(stu.id, a.id), e = effScore(a, r);
      const has = !!r && (r.score != null || r.st === 'missing');
      return { a: a, r: r, got: has ? e.got : null, counted: e.counted, raw: r && r.score != null ? Number(r.score) : null,
        pen: !!r && r.st === 'late' && r.score != null && e.got !== Number(r.score), latePct: latePct(a, r),
        done: isDone(r), past: isPastDue(a), days: daysLeft(a) };
    });
    const nm = String(raw.name || sub.name);
    return { id: sub.id, code: sub.code, name: nm, label: (sub.code ? sub.code + ' ' : '') + nm, term: sub.term, teacher: raw.teacher || '',
      settings: DB.settings, g: g, next: nextGrade(g), att: attStats(stu),
      sessions: DB.sessions.filter(function (x) { return x.cls === stu.cls; }), marks: (DB.att || {})[stu.id] || {}, items: items };
  });
  window.__cs = saved;
  return { student: stu, subjects: out };
}
return { build: build, TYPES: TYPES, TYPE_NAME: TYPE_NAME, ST_LABEL: ST_LABEL, defaults: defaults };
})({}, { getItem: function () { return null; }, setItem: function () {} });
