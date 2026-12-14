"""รัน SQL ผ่าน Supabase Management API (HTTPS) — ไม่ต้องใช้รหัสฐานข้อมูล"""
import json, os, sys, glob, urllib.request, urllib.error

REF, TOKEN = os.environ['REF'], os.environ['TOKEN']
URL = f'https://api.supabase.com/v1/projects/{REF}/database/query'

def q(sql):
    req = urllib.request.Request(URL, data=json.dumps({'query': sql}).encode(), method='POST',
        headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json', 'User-Agent': 'kruaof-ci'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read() or b'null')
    except urllib.error.HTTPError as e:
        print('::error::' + e.read().decode()[:2000]); sys.exit(1)

def status():
    req = urllib.request.Request(f'https://api.supabase.com/v1/projects/{REF}', headers={'Authorization': 'Bearer ' + TOKEN, 'User-Agent': 'kruaof-ci'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r: j = json.loads(r.read()); print('สถานะโปรเจ็กต์:', j.get('status'), '·', j.get('name'), '·', j.get('region'))
    except urllib.error.HTTPError as e: print('ดูสถานะโปรเจ็กต์ไม่ได้ (HTTP', e.code, ')', e.read().decode()[:300])
# status()  # ต้องมีสิทธิ์ project_admin_read (กุญแจปัจจุบันไม่มี)

ins = os.environ.get('INSPECT', '').strip()
if ins:
    path = os.path.join('supabase/inspect', os.path.basename(ins))
    for i, part in enumerate(open(path).read().split('\n-- @@\n')):
        if part.strip():
            print(f'===== ส่วนที่ {i+1} =====')
            print(json.dumps(q(part), ensure_ascii=False, indent=1))
    sys.exit(0)

q("create table if not exists public.kruaof_migrations(name text primary key, applied_at timestamptz default now());"
  "alter table public.kruaof_migrations enable row level security;")
done = {r['name'] for r in q('select name from public.kruaof_migrations') or []}
files = sorted(glob.glob('supabase/migrations/*.sql'))
todo = [f for f in files if os.path.basename(f) not in done]
print(f'มีทั้งหมด {len(files)} ไฟล์ · รันแล้ว {len(done)} · จะรัน {len(todo)}')
for f in todo:
    name = os.path.basename(f)
    print('→ รัน', name)
    sql = open(f).read()
    q('begin;\n' + sql + f"\ninsert into public.kruaof_migrations(name) values ('{name}');\ncommit;")
    print('  ✓ เสร็จ')
print('เรียบร้อย')
