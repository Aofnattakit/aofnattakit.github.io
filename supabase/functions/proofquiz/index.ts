// ProofQuiz บนฐานข้อมูลกลาง BJ1 — Edge Function (Deno)
// deploy: GitHub Actions (supabase.yml) · ไม่ตรวจ JWT ที่ประตู (--no-verify-jwt) เพราะนักเรียนไม่ได้เข้าระบบ Supabase
// ความปลอดภัย: ตารางทั้งหมดเข้าได้ผ่านฟังก์ชันที่อนุญาตเฉพาะ service_role · นักเรียนตรวจ PIN ทุกคำสั่งสำคัญ · ครูตรวจรหัสครูหรือบัญชี Google
import { run } from './runner.js';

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return new Response(JSON.stringify({ ok: true, service: 'ProofQuiz · BJ1' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  let out;
  try { out = await run(await req.text(), { rpc, userId }); }
  catch (e) { console.error(e); out = { ok: false, error: 'ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้ง', code: 'server' }; }
  return new Response(JSON.stringify(out), { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
});
