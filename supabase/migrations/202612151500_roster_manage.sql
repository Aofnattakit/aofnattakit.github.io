-- จัดการรายชื่อห้อง: ย้ายออก (เก็บคะแนนไว้), เรียงเลขที่ใหม่, คำขอแก้ไขจากครูท่านอื่น
alter table public.cr_students add column if not exists moved_at timestamptz;

create table if not exists public.cr_edit_requests (
  id bigserial primary key,
  teacher_id uuid not null references public.cr_teachers(id) on delete cascade,
  kind text not null check (kind in ('move_out','restore','edit','renumber')),
  student_code text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','done','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists cr_edit_requests_pending on public.cr_edit_requests(status) where status = 'pending';
alter table public.cr_edit_requests enable row level security;
revoke all on public.cr_edit_requests from anon;
grant select on public.cr_edit_requests to authenticated;
drop policy if exists cr_edit_req_sel on public.cr_edit_requests;
create policy cr_edit_req_sel on public.cr_edit_requests for select to authenticated
  using (teacher_id = auth.uid() or cr_is_admin());

-- ข้อมูลครู + นักเรียนที่ย้ายออก + คำขอที่รออนุมัติของตัวเอง
create or replace function public.cr_my_data() returns json
language plpgsql stable security invoker set search_path = public as $$
declare uid uuid := auth.uid(); v_subs uuid[]; v_cls text[];
begin
  if not cr_is_teacher() then raise exception 'AUTH'; end if;
  select coalesce(array_agg(id), '{}'), coalesce(array_agg(distinct c) filter (where c is not null), '{}')
    into v_subs, v_cls
    from cr_subjects s left join lateral unnest(s.classes) c on true
    where s.teacher_id = uid and not s.archived;
  return json_build_object(
    'me', (select row_to_json(t) from cr_teachers t where t.id = uid),
    'subjects', coalesce((select json_agg(s order by s.sort, s.created_at) from cr_subjects s where s.teacher_id = uid and not s.archived), '[]'),
    'assignments', coalesce((select json_agg(a order by a.sort, a.created_at) from cr_assignments a where a.subject_id = any(v_subs)), '[]'),
    'students', coalesce((select json_agg(json_build_object('id', st.id, 'code', st.code, 'name', st.name, 'cls', st.cls, 'no', st.no, 'pin', st.pin) order by st.cls, st.no, st.code)
        from cr_students st where st.active and (cr_cls_match(st.cls, v_cls) or st.created_by = uid)), '[]'),
    'moved', coalesce((select json_agg(json_build_object('id', st.id, 'code', st.code, 'name', st.name, 'cls', st.cls, 'no', st.no,
        'moved', to_char(st.moved_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD')) order by st.cls, st.no, st.code)
        from cr_students st where not st.active and (cr_cls_match(st.cls, v_cls) or st.created_by = uid or cr_is_admin())), '[]'),
    'edits', coalesce((select json_agg(json_build_object('id', e.id, 'kind', e.kind, 'code', e.student_code, 'payload', e.payload) order by e.id)
        from cr_edit_requests e where e.teacher_id = uid and e.status = 'pending'), '[]'),
    'scores', coalesce((select json_agg(json_build_object('a', sc.assignment_id, 's', sc.student_id, 'score', sc.score, 'st', sc.status,
        'at', to_char(sc.submitted_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI'), 'note', sc.note))
        from cr_scores sc join cr_assignments a on a.id = sc.assignment_id where a.subject_id = any(v_subs)), '[]'),
    'att', coalesce((select json_agg(json_build_object('subj', at.subject_id, 'date', at.date, 'period', at.period, 'cls', at.cls, 's', at.student_id, 'st', at.st))
        from cr_attendance at where at.subject_id = any(v_subs)), '[]'),
    'log', coalesce((select json_agg(l) from (select to_char(at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI') as time, act, student_id, assignment_id, from_v, to_v, note
        from cr_log where subject_id = any(v_subs) order by at desc limit 300) l), '[]')
  );
end $$;

-- แอดมินย้ายออก / คืนสถานะ (ครูท่านอื่นใช้คำขอ)
create or replace function public.cr_set_moved(p_code text, p_moved boolean) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not cr_is_admin() then raise exception 'สำหรับแอดมินเท่านั้น'; end if;
  update cr_students set active = not p_moved, moved_at = case when p_moved then now() else null end where code = p_code;
  if not found then return json_build_object('error', 'ไม่พบเลขประจำตัวนี้'); end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.cr_renumber(p_map jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0;
begin
  if not cr_is_admin() then raise exception 'สำหรับแอดมินเท่านั้น'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_map, '[]'::jsonb)) loop
    update cr_students set no = nullif(r->>'no', '')::int where code = r->>'code';
    n := n + 1;
  end loop;
  return json_build_object('ok', true, 'n', n);
end $$;

create or replace function public.cr_request_edit(p_kind text, p_code text, p_payload jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if not cr_is_teacher() then raise exception 'AUTH'; end if;
  if p_kind not in ('move_out','restore','edit','renumber') then return json_build_object('error', 'ชนิดคำขอไม่ถูกต้อง'); end if;
  select id into v_id from cr_edit_requests
    where teacher_id = auth.uid() and status = 'pending' and kind = p_kind and coalesce(student_code, '') = coalesce(p_code, '')
      and (p_kind <> 'renumber' or payload->>'cls' = p_payload->>'cls');
  if found then
    update cr_edit_requests set payload = coalesce(p_payload, '{}'::jsonb), created_at = now() where id = v_id;
  else
    insert into cr_edit_requests(teacher_id, kind, student_code, payload) values (auth.uid(), p_kind, p_code, coalesce(p_payload, '{}'::jsonb)) returning id into v_id;
  end if;
  return json_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.cr_edit_list() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not cr_is_admin() then raise exception 'สำหรับแอดมินเท่านั้น'; end if;
  return coalesce((select json_agg(json_build_object('id', e.id, 'kind', e.kind, 'code', e.student_code, 'payload', e.payload,
      'teacher', t.name, 'at', to_char(e.created_at at time zone 'Asia/Bangkok', 'DD/MM HH24:MI'),
      'student', case when s.id is null then null else json_build_object('name', s.name, 'cls', s.cls, 'no', s.no, 'active', s.active) end) order by e.id)
    from cr_edit_requests e join cr_teachers t on t.id = e.teacher_id left join cr_students s on s.code = e.student_code
    where e.status = 'pending'), '[]'::json);
end $$;

create or replace function public.cr_edit_decide(p_id bigint, p_ok boolean) returns json
language plpgsql security definer set search_path = public as $$
declare e cr_edit_requests; r jsonb;
begin
  if not cr_is_admin() then raise exception 'สำหรับแอดมินเท่านั้น'; end if;
  select * into e from cr_edit_requests where id = p_id and status = 'pending';
  if not found then return json_build_object('error', 'คำขอนี้ถูกจัดการไปแล้ว'); end if;
  if p_ok then
    if e.kind = 'move_out' then update cr_students set active = false, moved_at = now() where code = e.student_code;
    elsif e.kind = 'restore' then update cr_students set active = true, moved_at = null where code = e.student_code;
    elsif e.kind = 'edit' then
      update cr_students set
        name = coalesce(nullif(trim(e.payload->>'name'), ''), name),
        cls = coalesce(nullif(trim(e.payload->>'cls'), ''), cls),
        no = case when e.payload ? 'no' then nullif(e.payload->>'no', '')::int else no end
      where code = e.student_code;
    elsif e.kind = 'renumber' then
      for r in select * from jsonb_array_elements(coalesce(e.payload->'map', '[]'::jsonb)) loop
        update cr_students set no = nullif(r->>'no', '')::int where code = r->>'code';
      end loop;
    end if;
  end if;
  update cr_edit_requests set status = case when p_ok then 'done' else 'rejected' end, decided_at = now() where id = p_id;
  return json_build_object('ok', true);
end $$;

-- ตัวเลขแดงบนปุ่ม 🤝 = ครูขอเข้าใช้ + คำขอแก้รายชื่อ
create or replace function public.cr_pending_count() returns int
language sql stable security definer set search_path = public as $$
  select ((select count(*) from cr_requests where status = 'pending') + (select count(*) from cr_edit_requests where status = 'pending'))::int
$$;

revoke all on function public.cr_set_moved(text, boolean), public.cr_renumber(jsonb), public.cr_request_edit(text, text, jsonb),
  public.cr_edit_list(), public.cr_edit_decide(bigint, boolean) from public, anon;
grant execute on function public.cr_set_moved(text, boolean), public.cr_renumber(jsonb), public.cr_request_edit(text, text, jsonb),
  public.cr_edit_list(), public.cr_edit_decide(bigint, boolean) to authenticated;
