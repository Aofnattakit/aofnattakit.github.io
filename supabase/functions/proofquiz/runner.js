/* ตัวกลางของ ProofQuiz บนฐานข้อมูลกลาง BJ1
   - รับคำสั่งแบบเดียวกับ Apps Script เดิม ({action, payload}) แล้วส่งให้ Core ของ ProofQuiz ทำงานเหมือนเดิมทุกอย่าง
   - Core เป็นโค้ดแบบซิงก์ จึงโหลดข้อมูลที่ต้องใช้ไว้ก่อน ถ้า Core ขอข้อมูลที่ยังไม่ได้โหลด จะโหลดเพิ่มแล้วทำคำสั่งใหม่ (การบันทึกเกิดครั้งเดียวตอนจบ)
   - นักเรียนเข้าด้วยเลขประจำตัว + PIN ของ BJ1 · ครูเข้าด้วยรหัสครูเดิม หรือบัญชี Google ที่เข้า Smart Score ไว้แล้ว
   ใช้ได้ทั้ง Deno (index.ts) และ Node (ทดสอบ) — env = { rpc(fn, args), userId(jwt), now? } */
import { Core } from './pq-core.js';

class NeedData { constructor(need) { this.need = need; } }
const STUDENT_AUTH = { login: 1, start: 1, result: 1, practice: 1, practiceDone: 1 };
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const err = (msg, code) => ({ ok: false, error: msg, code });

function makeStore(D, need, authed, ops) {
  const pairs = new Set((need.attempts || []).map((x) => x.e + '|' + x.s)), exams = new Set(need.exams || []);
  let atts = (D.attempts || []).slice();
  let summary = D.summary, practice = D.practice;
  const kv = Object.assign({}, D.kv || {});
  const roster = (D.roster || []).map((r) => (authed && r.sid === authed.sid ? Object.assign({}, r, { pin: authed.pin }) : r));
  if (authed && !roster.some((r) => r.sid === authed.sid)) roster.push(Object.assign({}, authed));
  const has = (e, s) => exams.has(e) || pairs.has(e + '|' + s);
  return {
    getSettings: () => clone(kv.settings || {}),
    saveSettings: (v) => { kv.settings = clone(v); ops.push({ op: 'kv', k: 'settings', v: kv.settings }); },
    getRoster: () => roster.map((r) => Object.assign({}, r)),
    saveRoster: () => { throw new Error('ROSTER'); },
    getRounds: () => clone(kv.rounds || []),
    saveRounds: (v) => { kv.rounds = clone(v); ops.push({ op: 'kv', k: 'rounds', v: kv.rounds }); },
    getSets: () => clone(kv.sets || []),
    saveSets: (v) => { kv.sets = clone(v); ops.push({ op: 'kv', k: 'sets', v: kv.sets }); },
    getAttempts: (e, s) => { e = String(e); s = String(s); if (!has(e, s)) throw new NeedData({ attempts: [{ e, s }] }); return clone(atts.filter((a) => a.examId === e && String(a.sid) === s)); },
    listAttempts: (e) => { e = String(e); if (!exams.has(e)) throw new NeedData({ exams: [e] }); return clone(atts.filter((a) => a.examId === e)); },
    putAttempt: (a) => { a = clone(a); atts = atts.filter((x) => !(x.examId === a.examId && String(x.sid) === String(a.sid) && x.no === a.no)).concat([a]); ops.push({ op: 'att', data: a }); },
    deleteAttempts: (e, s) => { atts = atts.filter((x) => !(x.examId === e && String(x.sid) === String(s))); ops.push({ op: 'delAtt', examId: e, sid: String(s) }); },
    dropRound: (e) => { atts = atts.filter((x) => x.examId !== e); ops.push({ op: 'dropRound', examId: e }); },
    listSummary: () => { if (!summary) throw new NeedData({ summary: true }); return clone(summary); },
    putSummary: (row) => { row = clone(row); if (summary) summary = summary.filter((x) => !(x.examId === row.examId && String(x.sid) === String(row.sid))).concat([row]); ops.push({ op: 'sum', data: row }); },
    deleteSummary: (e, s) => { if (summary) summary = summary.filter((x) => !(x.examId === e && String(x.sid) === String(s))); ops.push({ op: 'delSum', examId: e, sid: String(s) }); },
    listPractice: () => { if (!practice) throw new NeedData({ practice: true }); return clone(practice); },
    addPractice: (row) => { row = clone(row); if (practice) practice.push(row); ops.push({ op: 'prac', data: row }); }
  };
}
function mergeNeed(a, b) {
  return { attempts: (a.attempts || []).concat(b.attempts || []), exams: (a.exams || []).concat(b.exams || []), roster: a.roster || b.roster || '',
    one: a.one || [], summary: !!(a.summary || b.summary), practice: !!(a.practice || b.practice) };
}
async function load(env, need) {
  const D = await env.rpc('pq_load', { p_need: { attempts: need.attempts, exams: need.exams, roster: need.roster, one: need.one } });
  if (!need.summary) D.summary = null;
  if (!need.practice) D.practice = null;
  return D;
}

/* คำสั่งเพิ่มของ BJ1 (ไม่ได้อยู่ใน Core) */
async function bj1(action, p, env, teacherUid, D) {
  if (!teacherUid) return err('รหัสครูไม่ถูกต้อง');
  if (action === 'bj1Targets') return { ok: true, subjects: await env.rpc('pq_targets', { p_teacher: teacherUid }), links: D.links || {} };
  if (action === 'bj1Link') {
    const ids = [].concat(p.examIds || p.examId || []).map(String);
    const rounds = (D.kv && D.kv.rounds) || [];
    let aid = p.assignmentId || null;
    if (p.newAssignment) {
      const n = p.newAssignment;
      aid = await env.rpc('pq_new_assignment', { p_teacher: teacherUid, p_subject: n.subjectId, p_title: String(n.title || 'ProofQuiz'), p_type: n.type || 'pre', p_max: +n.max || 5, p_due: n.due || null });
    } else if (aid) {
      const subs = await env.rpc('pq_targets', { p_teacher: teacherUid });
      if (!subs.some((s) => (s.assignments || []).some((a) => a.id === aid))) return err('ชิ้นงานนี้ไม่ใช่ของครู');
    }
    for (const id of ids) {
      if (!rounds.some((r) => r.examId === id)) return err('ไม่พบรอบสอบ ' + id);
      await env.rpc('pq_link', { p_exam: id, p_assignment: aid });
    }
    return { ok: true, assignmentId: aid };
  }
  if (action === 'importLegacy') return importLegacy(p, env, D);
  return err('ไม่รู้จักคำสั่ง ' + action);
}

/* นำเข้าข้อมูลจาก Google Sheet เดิม (ครูเลือกไฟล์ .xlsx ในหน้าครู) · นำเข้าซ้ำได้ ไม่ซ้ำซ้อน */
async function importLegacy(p, env, D) {
  const x = p.data || {}, skip = new Set((p.skip || []).map(String)), remap = p.remap || {};
  const fix = (sid) => String(remap[String(sid)] || sid);
  const ops = [];
  const roster = new Set(((await env.rpc('pq_load', { p_need: { roster: 'all' } })).roster || []).map((r) => r.sid));
  const settings = Object.assign({}, x.settings || {}, { rosterLocked: true, joinCode: '' });
  ops.push({ op: 'kv', k: 'settings', v: settings });
  if (x.rounds) ops.push({ op: 'kv', k: 'rounds', v: x.rounds });
  if (x.sets) ops.push({ op: 'kv', k: 'sets', v: x.sets });
  let a = 0, s = 0, pr = 0; const missing = new Set();
  (x.attempts || []).forEach((r) => { if (skip.has(String(r.sid))) return; r.sid = fix(r.sid); if (!roster.has(r.sid)) missing.add(r.sid); ops.push({ op: 'att', data: r }); a++; });
  (x.summary || []).forEach((r) => { if (skip.has(String(r.sid))) return; r.sid = fix(r.sid); if (!roster.has(r.sid)) missing.add(r.sid); ops.push({ op: 'sum', data: r }); s++; });
  if (p.practice !== false) {
    const have = new Set((D.practice || []).map((r) => r.sid + '|' + r.at));
    (x.practice || []).forEach((r) => { if (skip.has(String(r.sid))) return; r.sid = fix(r.sid); if (have.has(r.sid + '|' + r.at)) return; ops.push({ op: 'prac', data: r }); pr++; });
  }
  for (let i = 0; i < ops.length; i += 200) await env.rpc('pq_save', { p_ops: ops.slice(i, i + 200) });
  return { ok: true, attempts: a, summary: s, practice: pr, notInRoster: [...missing] };
}

export async function run(body, env) {
  let action, p;
  try { const j = typeof body === 'string' ? JSON.parse(body || '{}') : body || {}; action = String(j.action || ''); p = j.payload || {}; }
  catch (e) { return err('ข้อมูลที่ส่งมาไม่ถูกต้อง'); }
  const now = env.now ? env.now() : Date.now();
  if (action === 'register') return err('ไม่ต้องลงทะเบียนแล้ว ใช้เลขประจำตัวและ PIN เดียวกับ BJ1 Smart Score');
  if (action === 'saveRoster') return err('รายชื่อนักเรียนแก้ได้ที่ BJ1 Smart Score › รายชื่อ (ProofQuiz ใช้รายชื่อชุดเดียวกัน)');

  /* ครู: บัญชี Google ที่เข้า Smart Score (p.jwt) หรือรหัสครูเดิม */
  let teacherUid = null;
  if (p.jwt) { try { teacherUid = await env.userId(String(p.jwt)); } catch (e) { teacherUid = null; } }
  delete p.jwt;
  /* นักเรียน: ตรวจ PIN กับ BJ1 (ผิด 5 ครั้ง พัก 10 นาที) */
  let authed = null;
  if (STUDENT_AUTH[action]) {
    const a = await env.rpc('pq_auth', { p_code: String(p.sid || ''), p_pin: String(p.pin || '') });
    if (!a || a.error) return err(a && a.error ? a.error : 'เข้าสู่ระบบไม่ได้');
    authed = { sid: a.sid, name: a.name, room: a.room, pin: String(p.pin).trim() };
    p.sid = a.sid; p.pin = authed.pin;
  }
  let need = { attempts: [], exams: [], roster: '', one: p.sid ? [String(p.sid)] : [], summary: false, practice: false };
  let D = await load(env, need);
  const s0 = (D.kv && D.kv.settings) || {};
  if (!teacherUid && p.pass != null && String(p.pass) !== '' && String(p.pass) === String(s0.teacherPass || '')) teacherUid = await env.rpc('pq_admin', {});
  if (teacherUid) p.pass = s0.teacherPass || Core.DEFAULTS.teacherPass; else if (p.pass != null) p.pass = '\u0000' + String(p.pass); /* รหัสผิด: กันไม่ให้ตรงกับค่าเริ่มต้นของ Core */
  if (/^bj1|^importLegacy$/.test(action)) {
    if (action === 'importLegacy') { need.practice = true; D = await load(env, need); }
    return bj1(action, p, env, teacherUid, D);
  }
  if (teacherUid) { need.roster = 'all'; D = await load(env, need); }

  for (let i = 0; i < 8; i++) {
    const ops = [], store = makeStore(D, need, authed, ops);
    let out;
    try { out = Core.handle(action, clone(p), store, now); }
    catch (e) {
      if (e instanceof NeedData) { need = mergeNeed(need, e.need); D = await load(env, need); continue; }
      if (e && e.message === 'ROSTER') return err('รายชื่อนักเรียนแก้ได้ที่ BJ1 Smart Score');
      throw e;
    }
    if (ops.length) await env.rpc('pq_save', { p_ops: ops });
    /* หลังคำสั่ง: สอบซ่อมผูกชิ้นงานเดียวกับรอบเดิม · ลบรอบแล้วเลิกผูก */
    if (out && out.ok) {
      const links = D.links || {};
      if (action === 'makeRetake' && out.round && out.round.retakeOf && links[out.round.retakeOf])
        await env.rpc('pq_link', { p_exam: out.round.examId, p_assignment: links[out.round.retakeOf].assignment });
      if (action === 'deleteRound' && links[p.examId]) await env.rpc('pq_link', { p_exam: String(p.examId), p_assignment: null });
      if (action === 'teacher' || action === 'screen') { out.bj1 = links; out.bj1Teacher = true; }
      if (action === 'teacher' && out.settings) { out.settings.rosterLocked = true; }
      if (action === 'config') { out.canRegister = false; out.bj1 = true; }
    }
    return out;
  }
  return err('ระบบยุ่ง ลองใหม่อีกครั้ง');
}
