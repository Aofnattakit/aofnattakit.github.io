select now() as ping, (select count(*) from public.cr_teachers) as teachers, (select count(*) from public.cr_students) as students;
