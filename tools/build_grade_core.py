#!/usr/bin/env python3
"""สร้าง sc/grade-core.js โดยคัดลอกฟังก์ชันคิดคะแนนจาก smartscore/index.html ตรง ๆ (ไม่เขียนใหม่)
BJ1 Smart Learn ใช้ไฟล์นี้ คะแนน/เกรดที่นักเรียนเห็นจึงคิดด้วยสูตรเดียวกับ Smart Score ทุกตัวอักษร
รันใหม่ทุกครั้งที่แก้สูตรใน Smart Score:  python3 tools/build_grade_core.py   (ตรวจ: --check)"""
import re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = (ROOT / "smartscore/index.html").read_text(encoding="utf-8")
OUT = ROOT / "sc/grade-core.js"

CONSTS = ["defaults", "TYPES", "TYPE_W", "TYPE_NAME", "ST_LABEL"]
FUNCS = ["clone", "gradeOf", "thCompare", "fmt", "normType", "normSettings", "curSid", "setCurSid", "splitCls", "normSubj",
         "inSubj", "subjOf", "subjLabel", "normDB", "assignsFor", "recOf", "scoreOf", "isDone", "dueDate", "isPastDue",
         "daysLeft", "lateDays", "latePct", "effScore", "behavior", "attStats", "bonusOf", "computeGrade", "nextGrade", "stuView"]

def grab(start):
    """ตัดข้อความตั้งแต่ start จนปิดวงเล็บปีกกา/บรรทัดคำสั่งครบ"""
    i = SRC.index("{", start) if SRC[start:].lstrip().startswith(("function",)) or "={" in SRC[start:start+200].split("\n")[0] else None
    if i is None:  # const X=[...]; หรือ const X={...};
        end = SRC.index(";\n", start); return SRC[start:end + 1]
    depth, j, q = 0, i, None
    while True:
        c = SRC[j]
        if q:
            if c == "\\": j += 2; continue
            if c == q: q = None
        elif c in "'\"`": q = c
        elif c == "{": depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0: break
        j += 1
    end = j + 1
    if SRC[end:end + 1] == ";": end += 1
    return SRC[start:end]

parts = []
for c in CONSTS:
    m = re.search(r"^const %s\s*=" % re.escape(c), SRC, re.M)
    if not m: sys.exit("ไม่พบ const " + c)
    parts.append(grab(m.start()))
for f in FUNCS:
    m = re.search(r"^function %s\(" % re.escape(f), SRC, re.M)
    if not m: sys.exit("ไม่พบ function " + f)
    parts.append(grab(m.start()))

body = "\n".join(parts)
js = """/* ไฟล์นี้สร้างอัตโนมัติจาก smartscore/index.html ด้วย tools/build_grade_core.py — ห้ามแก้มือ
   สูตรคิดคะแนน/เกรด/ส่งช้า/จิตพิสัย/การเข้าเรียน ชุดเดียวกับ BJ1 Smart Score ทุกตัวอักษร */
var SLGrade = (function (window, localStorage) {
%s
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
""" % body

if "--check" in sys.argv:
    if not OUT.exists() or OUT.read_text(encoding="utf-8") != js:
        sys.exit("sc/grade-core.js ไม่ตรงกับ smartscore/index.html — รัน python3 tools/build_grade_core.py")
    print("grade-core ตรงกับ Smart Score"); sys.exit(0)
OUT.write_text(js, encoding="utf-8"); print("เขียน", OUT, len(js), "ไบต์")
