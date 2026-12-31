// ProofQuiz บนฐานข้อมูลกลาง BJ1 — Edge Function (Deno)
// deploy: GitHub Actions (supabase.yml) · ไม่ตรวจ JWT ที่ประตู (--no-verify-jwt) เพราะนักเรียนไม่ได้เข้าระบบ Supabase
// ความปลอดภัย: ตารางทั้งหมดเข้าได้ผ่านฟังก์ชันที่อนุญาตเฉพาะ service_role · นักเรียนตรวจ PIN ทุกคำสั่งสำคัญ · ครูตรวจรหัสครูหรือบัญชี Google
import { run } from './runner.js';
import { isPhoto, photo } from './photo.js';

const URL0 = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY') || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info' };

async function rpc(fn: string, args: unknown) {
  const r = await fetch(`${URL0}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}
async function userId(jwt: string) {
  const r = await fetch(`${URL0}/auth/v1/user`, { headers: { apikey: ANON || SERVICE, Authorization: `Bearer ${jwt}` } });
  if (!r.ok) return null;
  const u = await r.json();
  if (!u || !u.id) return null;
  return (await rpc('pq_is_teacher', { p_uid: u.id })) ? u.id : null;
}

/* ภาพโจทย์ใน Storage (bucket ส่วนตัว pq-img) · path ในชุดข้อสอบเขียนเป็น pqimg/<ชุด>/<ไฟล์> */
const BUCKET = 'pq-img';
const key = (p: string) => p.replace(/^pqimg\//, '');
async function upload(path: string, b64: string, type: string) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const r = await fetch(`${URL0}/storage/v1/object/${BUCKET}/${key(path)}`, { method: 'POST', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': type, 'x-upsert': 'true', 'Cache-Control': 'max-age=31536000' }, body: bin });
  if (!r.ok) throw new Error('upload ' + r.status + ' ' + (await r.text()).slice(0, 200));
}
async function sign(paths: string[], seconds: number) {
  const out: Record<string, string> = {};
  for (let i = 0; i < paths.length; i += 200) {
    const part = paths.slice(i, i + 200);
    const r = await fetch(`${URL0}/storage/v1/object/sign/${BUCKET}`, { method: 'POST', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: seconds, paths: part.map(key) }) });
    if (!r.ok) throw new Error('sign ' + r.status);
    const arr = await r.json();
    (arr || []).forEach((x: { path: string; signedURL?: string }, j: number) => { if (x && x.signedURL) out[part[j]] = `${URL0}/storage/v1${x.signedURL}`; });
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return new Response(JSON.stringify({ ok: true, service: 'ProofQuiz · BJ1' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  let out;
  try { const raw = await req.text(); out = isPhoto(raw) ? await photo(raw, { url: URL0, service: SERVICE, rpc, userId }) : await run(raw, { rpc, userId, upload, sign }); }
  catch (e) { console.error(e); out = { ok: false, error: 'ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้ง', code: 'server' }; }
  return new Response(JSON.stringify(out), { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
});
