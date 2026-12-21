#!/usr/bin/env python3
"""สร้าง supabase/functions/proofquiz/pq-core.js จาก exam/index.html (QGen + Core ของ ProofQuiz ตรง ๆ ไม่เขียนใหม่)
Edge Function จึงตรวจข้อสอบ/คิดคะแนน/จับความเสี่ยง ด้วยโค้ดชุดเดียวกับหน้าเว็บทุกตัวอักษร
รันใหม่ทุกครั้งที่แก้ QGen หรือ Core ใน exam/index.html:  python3 tools/build_pq_core.py   (ตรวจ: --check)"""
import re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / "exam/index.html").read_text(encoding="utf-8")
blocks = re.findall(r"<script>\n(.*?)\n</script>", html, re.S)
qgen = [b for b in blocks if "var QGen = (function" in b]
core = [b for b in blocks if "var Core = (function" in b]
if len(qgen) != 1 or len(core) != 1: sys.exit("หา QGen/Core ใน exam/index.html ไม่เจอ")
js = ("// ไฟล์นี้สร้างอัตโนมัติจาก exam/index.html ด้วย tools/build_pq_core.py — ห้ามแก้มือ\n"
      + qgen[0] + "\n" + core[0] + "\nexport { QGen, Core };\n")
out = ROOT / "supabase/functions/proofquiz/pq-core.js"
if "--check" in sys.argv:
    if not out.exists() or out.read_text(encoding="utf-8") != js: sys.exit("pq-core.js ไม่ตรงกับ exam/index.html — รัน python3 tools/build_pq_core.py")
    print("pq-core ตรงกับ exam/index.html"); sys.exit(0)
out.write_text(js, encoding="utf-8"); print("เขียน", out, len(js), "ไบต์")
