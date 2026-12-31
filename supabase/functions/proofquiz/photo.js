/* ถ่ายรูปส่งงาน (Smart Learn → Smart Score) · อยู่ใน Edge Function เดียวกับ ProofQuiz แต่แยกไฟล์ ไม่ใช้โค้ดร่วมกับข้อสอบ
   รับเฉพาะ action ที่ขึ้นต้นด้วย photo. · กติกาทั้งหมดบังคับที่ฐานข้อมูล (202612311300_photo_work.sql) ที่นี่แค่ออกลิงก์อัปโหลด/ดูรูปแบบลงชื่อ */
const BUCKET = 'cr-work', TTL = 3600;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const thumb = (p) => p.replace(/\.jpg$/, '_t.jpg');
const bad = (error) => ({ ok: false, error });

export const isPhoto = (raw) => raw.length < 20000 && /"action"\s*:\s*"photo\./.test(raw);

export async function photo(raw, env) {
  const { url, service, rpc, userId } = env, f = env.fetch || fetch;
  const H = { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' };
  const st = async (method, path, body, more) => {
    const r = await f(`${url}/storage/v1/${path}`, { method, headers: { ...H, ...more }, body: JSON.stringify(body || {}) });
    if (!r.ok) throw new Error(`storage ${method} ${r.status}`);
    return r.json();
  };
  const sign = async (paths) => {
    if (!paths.length) return {};
    const L = await st('POST', `object/sign/${BUCKET}`, { expiresIn: TTL, paths }), out = {};
    L.forEach((x, i) => { if (x && x.signedURL) out[paths[i]] = `${url}/storage/v1${x.signedURL}`; });
    return out;
  };
  const put = async (p) => `${url}/storage/v1${(await st('POST', `object/upload/sign/${BUCKET}/${p}`, {}, { 'x-upsert': 'true' })).url}`;
  const sweep = async () => {   // ลบรูปที่เลิกใช้แล้วจริง ๆ ทีละไม่เกิน 100 ไฟล์
    try { const L = await rpc('cr_ph_sweep', {}); if (L && L.length) { await st('DELETE', `object/${BUCKET}`, { prefixes: L }); await rpc('cr_ph_sweep', { p_done: L }); } } catch (e) { console.error('sweep', e); }
  };
  let b; try { b = JSON.parse(raw); } catch (e) { return bad('คำขอไม่ถูกต้อง'); }
  const p = b.payload || {}, code = String(p.code || ''), pin = String(p.pin || '');
  switch (b.action) {
    case 'photo.start': {
      if (!UUID.test(p.a || '')) return bad('ไม่พบงานนี้');
      const r = await rpc('cr_ph_start', { p_code: code, p_pin: pin, p_asg: p.a, p_n: Number(p.n) | 0 });
      if (r.error) return bad(r.error);
      const urls = await Promise.all(r.paths.concat(thumb(r.paths[0])).map(put));
      return { ok: true, id: r.id, thumb: urls.pop(), urls };
    }
    case 'photo.finish': {
      if (!UUID.test(p.id || '')) return bad('ไม่พบการส่งนี้');
      const r = await rpc('cr_ph_finish', { p_code: code, p_pin: pin, p_id: p.id });
      if (r.error) return bad(r.error);
      await sweep(); return { ok: true };
    }
    case 'photo.view': {
      if (!UUID.test(p.a || '')) return bad('ไม่พบงานนี้');
      const r = await rpc('cr_ph_view', { p_code: code, p_pin: pin, p_asg: p.a });
      if (r.error) return bad(r.error);
      const m = await sign(r.paths); return { ok: true, urls: r.paths.map((x) => m[x] || '') };
    }
    case 'photo.sign': {   // ครู: เฉพาะงานในรายวิชาของตัวเอง (ตรวจที่ cr_ph_paths)
      const uid = await userId(String(p.jwt || '')); if (!uid) return { ...bad('กรุณาเข้าสู่ระบบใหม่'), code: 'auth' };
      const ids = (Array.isArray(p.ids) ? p.ids : []).filter((x) => UUID.test(x)).slice(0, 80);
      const m = await rpc('cr_ph_paths', { p_uid: uid, p_ids: ids }), pick = (L) => (p.thumb ? (L[0] ? [thumb(L[0])] : []) : L);
      const s = await sign(Object.values(m).flatMap(pick)), out = {};
      Object.keys(m).forEach((id) => { out[id] = pick(m[id]).map((x) => s[x] || ''); });
      return { ok: true, urls: out, ttl: TTL };
    }
  }
  return bad('ไม่รู้จักคำสั่ง');
}
