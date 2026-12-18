-- =====================================================================
-- SIM SEKOLAH TERPADU — Skema Supabase (PostgreSQL)
-- Jalankan seluruh file ini di Supabase Dashboard > SQL Editor.
-- Berisi: tabel, trigger, fungsi bantu RBAC, kebijakan RLS,
--         view student_performance_index, dan tabel settings.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. TIPE & TABEL
-- ---------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum
    ('admin', 'guru', 'bk_inklusi', 'pembina_ekskul', 'siswa_ortu');
exception when duplicate_object then null; end $$;

-- 1.1 profiles (1:1 dengan auth.users)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  nip_nisn    text unique,
  role        public.user_role not null default 'siswa_ortu',  -- default paling aman
  avatar_url  text,
  created_at  timestamptz not null default now()
);

-- 1.2 classes
create table if not exists public.classes (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null unique,                 -- VII-A, VIII-B, IX-C
  homeroom_teacher_id  uuid references public.profiles(id) on delete set null
);

-- 1.3 teaching_assignments (TAMBAHAN: agar "guru mapel" hanya bisa input kelas yang diajar)
create table if not exists public.teaching_assignments (
  id            uuid primary key default gen_random_uuid(),
  teacher_id    uuid not null references public.profiles(id) on delete cascade,
  class_id      uuid not null references public.classes(id) on delete cascade,
  subject_name  text not null,
  unique (teacher_id, class_id, subject_name)
);

-- 1.4 students (profile_id = akun siswa/orang tua, opsional)
create table if not exists public.students (
  id              uuid primary key default gen_random_uuid(),
  nisn            text not null unique,
  full_name       text not null,
  class_id        uuid references public.classes(id) on delete set null,
  gender          text not null check (gender in ('L', 'P')),
  is_inclusion    boolean not null default false,
  inclusion_type  text not null default 'Reguler',           -- Reguler, ADHD, Disleksia, dll
  parent_contact  text,
  profile_id      uuid unique references public.profiles(id) on delete set null
);
create index if not exists students_class_idx on public.students(class_id);

-- 1.5 attendances
create table if not exists public.attendances (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.students(id) on delete cascade,
  date           date not null,
  status         text not null check (status in ('Hadir', 'Sakit', 'Izin', 'Alpa')),
  notes          text,
  gdrive_file_id text,                                       -- surat izin/sakit di Google Drive
  unique (student_id, date)
);
create index if not exists attendances_date_idx on public.attendances(date);

-- 1.6 grades  (average_score diisi trigger agar bobot bisa diubah lewat settings)
create table if not exists public.grades (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.students(id) on delete cascade,
  subject_name   text not null,
  semester       text not null,                              -- contoh: '2026/2027-Ganjil'
  -- tp_scores: nilai TP1, TP2, … (array JSON; null = belum diisi). Bila tidak kosong, task_score = rata-rata TP yang terisi (diisi trigger).
  tp_scores      jsonb not null default '[]'::jsonb check (jsonb_typeof(tp_scores) = 'array' and jsonb_array_length(tp_scores) <= 12),
  task_score     numeric(5,2) not null default 0 check (task_score    between 0 and 100),
  midterm_score  numeric(5,2) not null default 0 check (midterm_score between 0 and 100),
  final_score    numeric(5,2) not null default 0 check (final_score   between 0 and 100),
  average_score  numeric(5,2) not null default 0,
  unique (student_id, subject_name, semester)
);

-- 1.7 school_programs
create table if not exists public.school_programs (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null,
  description          text,
  start_date           date,
  end_date             date,
  status               text not null default 'Direncanakan'
                       check (status in ('Direncanakan', 'Berjalan', 'Selesai')),
  gdrive_proposal_url  text
);

-- 1.8 extracurriculars
create table if not exists public.extracurriculars (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  mentor_id  uuid references public.profiles(id) on delete set null,
  schedule   text
);

-- 1.9 extracurricular_members
create table if not exists public.extracurricular_members (
  id               uuid primary key default gen_random_uuid(),
  ekskul_id        uuid not null references public.extracurriculars(id) on delete cascade,
  student_id       uuid not null references public.students(id) on delete cascade,
  attendance_rate  numeric(5,2) not null default 0 check (attendance_rate between 0 and 100),
  unique (ekskul_id, student_id)
);

-- 1.10 violations
create table if not exists public.violations (
  id                   uuid primary key default gen_random_uuid(),
  student_id           uuid not null references public.students(id) on delete cascade,
  date                 date not null default current_date,
  violation_type       text not null,
  points               integer not null default 0 check (points >= 0),
  chronology           text,
  action_taken         text,
  gdrive_evidence_url  text
);

-- 1.11 inclusion_records (SENSITIF — hanya admin & bk_inklusi)
create table if not exists public.inclusion_records (
  id                         uuid primary key default gen_random_uuid(),
  student_id                 uuid not null unique references public.students(id) on delete cascade,
  diagnosis_summary          text,
  learning_accommodation     text,                           -- PPI
  gdrive_assessment_pdf_url  text
);

-- 1.12 settings (key-value)
create table if not exists public.settings (
  key         text primary key,
  value       text not null,
  description text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id)
);

insert into public.settings (key, value, description) values
  ('school_name',            'UPTD SPF SD Negeri Garuda',  'Nama sekolah'),
  ('current_semester',       '2026/2027-Ganjil',           'Semester aktif (dipakai di Daftar Nilai)'),
  ('weight_academic',        '40',  'Bobot Indeks Prestasi: Rata-rata akademik (%)'),
  ('weight_attendance',      '30',  'Bobot Indeks Prestasi: Kehadiran (%)'),
  ('weight_extracurricular', '20',  'Bobot Indeks Prestasi: Keaktifan program & ekskul (%)'),
  ('weight_discipline',      '10',  'Bobot Indeks Prestasi: Kedisiplinan (%)'),
  ('grade_weight_task',      '30',  'Bobot nilai: tugas'),
  ('grade_weight_midterm',   '30',  'Bobot nilai: UTS'),
  ('grade_weight_final',     '40',  'Bobot nilai: UAS'),
  ('teacher_attendance_url', 'https://vercel.app', 'Link URL Sistem Presensi Guru (iframe)')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- 2. FUNGSI BANTU RBAC  (SECURITY DEFINER agar tidak rekursif dengan RLS)
-- ---------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.has_role(variadic roles public.user_role[])
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_user_role() = any(roles), false)
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin', 'guru', 'bk_inklusi', 'pembina_ekskul')
$$;

create or replace function public.is_own_student(sid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s
                 where s.id = sid and s.profile_id = auth.uid())
$$;

-- admin, wali kelas, atau guru mapel di kelas tersebut
create or replace function public.can_manage_class(cid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('admin')
      or (public.has_role('guru') and (
            exists (select 1 from public.classes c
                    where c.id = cid and c.homeroom_teacher_id = auth.uid())
         or exists (select 1 from public.teaching_assignments t
                    where t.class_id = cid and t.teacher_id = auth.uid())))
$$;

create or replace function public.can_manage_student(sid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_manage_class((select class_id from public.students where id = sid))
$$;

-- ---------------------------------------------------------------------
-- 3. TRIGGER
-- ---------------------------------------------------------------------
-- 3.1 Profil otomatis saat user mendaftar (role default 'siswa_ortu').
-- Naikkan role lewat menu Pengaturan (admin) atau SQL.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name',
                   new.raw_user_meta_data->>'name',
                   split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3.2 Cegah eskalasi hak akses: hanya admin yang boleh mengubah role / nip_nisn
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null  -- null = SQL Editor / service role
     and (new.role is distinct from old.role or new.nip_nisn is distinct from old.nip_nisn)
     and not public.has_role('admin') then
    raise exception 'Hanya admin yang boleh mengubah role atau NIP/NISN';
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- 3.3 Hitung nilai akhir memakai bobot dari settings (hanya trigger yang menulis task_score/average_score)
--     task_score = rata-rata TP yang sudah terisi (TP kosong tidak dihitung 0); tanpa TP, task_score diisi manual.
create or replace function public.compute_average_score()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  wt numeric; wm numeric; wf numeric; total numeric;
  el jsonb; v numeric; tp_sum numeric := 0; tp_n int := 0;
begin
  if jsonb_array_length(new.tp_scores) > 0 then
    for el in select value from jsonb_array_elements(new.tp_scores) loop
      if jsonb_typeof(el) = 'null' then continue; end if;
      if jsonb_typeof(el) <> 'number' then raise exception 'Nilai TP harus berupa angka 0-100'; end if;
      v := (el #>> '{}')::numeric;
      if v < 0 or v > 100 then raise exception 'Nilai TP harus antara 0 dan 100'; end if;
      tp_sum := tp_sum + v; tp_n := tp_n + 1;
    end loop;
    new.task_score := case when tp_n > 0 then round(tp_sum / tp_n, 2) else 0 end;
  end if;

  select coalesce((select value::numeric from public.settings where key = 'grade_weight_task'),    30),
         coalesce((select value::numeric from public.settings where key = 'grade_weight_midterm'), 30),
         coalesce((select value::numeric from public.settings where key = 'grade_weight_final'),   40)
    into wt, wm, wf;
  total := nullif(wt + wm + wf, 0);
  new.average_score := round(
    (new.task_score * wt + new.midterm_score * wm + new.final_score * wf) / coalesce(total, 1), 2);
  return new;
end $$;

drop trigger if exists grades_compute_average on public.grades;
create trigger grades_compute_average
  before insert or update on public.grades
  for each row execute function public.compute_average_score();

-- Hitung ulang semua nilai setelah admin mengubah bobot nilai
create or replace function public.recalculate_all_grades()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Hanya admin'; end if;
  update public.grades set task_score = task_score;   -- memicu trigger
end $$;

-- 3.4 Validasi settings (angka bobot 0-100, URL presensi harus https)
create or replace function public.validate_setting()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.key like 'weight\_%' or new.key like 'grade\_weight\_%' then
    if new.value !~ '^\d+(\.\d+)?$' or new.value::numeric > 100 then
      raise exception 'Nilai % harus angka 0-100', new.key;
    end if;
  end if;
  if new.key = 'teacher_attendance_url' and new.value !~* '^https://[^\s]+$' then
    raise exception 'URL presensi guru harus diawali https:// (tanpa spasi)';
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists settings_validate on public.settings;
create trigger settings_validate
  before insert or update on public.settings
  for each row execute function public.validate_setting();

-- ---------------------------------------------------------------------
-- 4. VIEW INDEKS PRESTASI SISWA (0 - 100 %)
--    Default bobot: 40% akademik, 30% kehadiran, 20% ekskul, 10% disiplin.
--    Bobot dibaca dari tabel settings dan dinormalisasi (dibagi total bobot),
--    sehingga tetap valid walau total tidak persis 100.
--
--    CATATAN KEAMANAN: view ini berjalan sebagai pemilik (bukan security_invoker)
--    supaya guru tetap bisa melihat TOTAL poin pelanggaran tanpa akses ke tabel
--    violations (kronologi, bukti). Akses baris dibatasi di klausa WHERE:
--    staf melihat semua, siswa_ortu hanya anaknya sendiri.
-- ---------------------------------------------------------------------
create or replace view public.student_performance_index as
with w as (
  select
    coalesce((select value::numeric from public.settings where key = 'weight_academic'),        40) as wa,
    coalesce((select value::numeric from public.settings where key = 'weight_attendance'),      30) as wt,
    coalesce((select value::numeric from public.settings where key = 'weight_extracurricular'), 20) as we,
    coalesce((select value::numeric from public.settings where key = 'weight_discipline'),      10) as wd
),
acad as (
  select student_id, avg(average_score) as v from public.grades group by student_id
),
att as (   -- hari efektif = jumlah baris absensi siswa tsb
  select student_id,
         100.0 * count(*) filter (where status = 'Hadir') / nullif(count(*), 0) as v
  from public.attendances group by student_id
),
eks as (
  select m.student_id,
         avg(m.attendance_rate) as v,
         string_agg(e.name, ', ' order by e.name) as names
  from public.extracurricular_members m
  join public.extracurriculars e on e.id = m.ekskul_id
  group by m.student_id
),
vio as (
  select student_id, sum(points) as pts from public.violations group by student_id
),
base as (
  select
    s.id as student_id, s.nisn, s.full_name, s.class_id, c.name as class_name,
    s.gender, s.is_inclusion, s.inclusion_type,
    coalesce(eks.names, '') as ekskul_names,
    round(coalesce(acad.v, 0), 2)                         as academic_pct,
    round(coalesce(att.v,  0), 2)                         as attendance_pct,
    round(coalesce(eks.v,  0), 2)                         as extracurricular_pct,
    coalesce(vio.pts, 0)                                  as violation_points,
    greatest(100 - coalesce(vio.pts, 0), 0)               as discipline_pct
  from public.students s
  left join public.classes c on c.id = s.class_id
  left join acad on acad.student_id = s.id
  left join att  on att.student_id  = s.id
  left join eks  on eks.student_id  = s.id
  left join vio  on vio.student_id  = s.id
  where public.is_staff() or s.profile_id = auth.uid()
)
select
  base.*,
  round(
    (base.academic_pct * w.wa + base.attendance_pct * w.wt
     + base.extracurricular_pct * w.we + base.discipline_pct * w.wd)
    / nullif(w.wa + w.wt + w.we + w.wd, 0), 2
  ) as performance_index
from base cross join w;

-- Ringkasan per kelas (untuk grafik batang dashboard)
create or replace view public.class_performance_summary as
select class_name,
       count(*)                          as total_students,
       round(avg(performance_index), 2)  as avg_performance_index
from public.student_performance_index
group by class_name;

revoke all on public.student_performance_index from anon, public;
revoke all on public.class_performance_summary from anon, public;
grant select on public.student_performance_index to authenticated;
grant select on public.class_performance_summary to authenticated;

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles                 enable row level security;
alter table public.classes                  enable row level security;
alter table public.teaching_assignments     enable row level security;
alter table public.students                 enable row level security;
alter table public.attendances              enable row level security;
alter table public.grades                   enable row level security;
alter table public.school_programs          enable row level security;
alter table public.extracurriculars         enable row level security;
alter table public.extracurricular_members  enable row level security;
alter table public.violations               enable row level security;
alter table public.inclusion_records        enable row level security;
alter table public.settings                 enable row level security;

-- profiles ------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());       -- role dijaga trigger
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));

-- classes -------------------------------------------------------------
create policy classes_select on public.classes for select to authenticated using (true);
create policy classes_admin  on public.classes for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));

-- teaching_assignments ------------------------------------------------
create policy ta_select on public.teaching_assignments for select to authenticated
  using (teacher_id = auth.uid() or public.has_role('admin'));
create policy ta_admin on public.teaching_assignments for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));

-- students ------------------------------------------------------------
create policy students_select on public.students for select to authenticated
  using (public.is_staff() or profile_id = auth.uid());
create policy students_admin on public.students for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));

-- attendances ---------------------------------------------------------
create policy att_select on public.attendances for select to authenticated
  using (public.is_staff() or public.is_own_student(student_id));
create policy att_write on public.attendances for all to authenticated
  using (public.can_manage_student(student_id))
  with check (public.can_manage_student(student_id));

-- grades --------------------------------------------------------------
create policy grades_select on public.grades for select to authenticated
  using (public.is_staff() or public.is_own_student(student_id));
create policy grades_write on public.grades for all to authenticated
  using (public.can_manage_student(student_id))
  with check (public.can_manage_student(student_id));

-- school_programs -----------------------------------------------------
create policy programs_select on public.school_programs for select to authenticated using (true);
create policy programs_admin  on public.school_programs for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));

-- extracurriculars ----------------------------------------------------
create policy ekskul_select on public.extracurriculars for select to authenticated using (true);
create policy ekskul_admin  on public.extracurriculars for all to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
create policy ekskul_mentor_update on public.extracurriculars for update to authenticated
  using (mentor_id = auth.uid()) with check (mentor_id = auth.uid());

-- extracurricular_members --------------------------------------------
create policy ekskul_m_select on public.extracurricular_members for select to authenticated
  using (public.is_staff() or public.is_own_student(student_id));
create policy ekskul_m_write on public.extracurricular_members for all to authenticated
  using (public.has_role('admin') or exists (
           select 1 from public.extracurriculars e
           where e.id = ekskul_id and e.mentor_id = auth.uid()))
  with check (public.has_role('admin') or exists (
           select 1 from public.extracurriculars e
           where e.id = ekskul_id and e.mentor_id = auth.uid()));

-- violations (hanya admin & bk_inklusi) ------------------------------
create policy violations_all on public.violations for all to authenticated
  using (public.has_role('admin', 'bk_inklusi'))
  with check (public.has_role('admin', 'bk_inklusi'));

-- inclusion_records (SENSITIF: hanya admin & bk_inklusi) -------------
create policy inclusion_all on public.inclusion_records for all to authenticated
  using (public.has_role('admin', 'bk_inklusi'))
  with check (public.has_role('admin', 'bk_inklusi'));

-- settings ------------------------------------------------------------
-- URL presensi guru: hanya admin & guru yang boleh membaca.
-- Pengaturan lain (bobot, nama sekolah, semester): semua pengguna login
-- (tidak sensitif; siswa_ortu butuh bobot agar rincian indeks konsisten).
create policy settings_select on public.settings for select to authenticated
  using (
    case when key = 'teacher_attendance_url'
         then public.has_role('admin', 'guru')
         else true end
  );
create policy settings_update_admin on public.settings for update to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
create policy settings_insert_admin on public.settings for insert to authenticated
  with check (public.has_role('admin'));
-- (tidak ada policy DELETE: baris settings tidak bisa dihapus lewat API)

-- ---------------------------------------------------------------------
-- 6. BOOTSTRAP ADMIN PERTAMA
-- Daftar/login sekali lewat aplikasi, lalu jalankan (ganti emailnya):
--
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'kepsek@sekolah.sch.id');
-- ---------------------------------------------------------------------
