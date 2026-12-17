-- =====================================================================
-- PATCH 01 — jalankan SEKALI di SQL Editor jika schema.sql sudah pernah dijalankan.
-- (Untuk database baru, cukup jalankan schema.sql terbaru; patch ini tidak perlu.)
-- Isi: izin tabel untuk pengguna login, setting semester aktif,
--      dan kebijakan baca settings yang lebih longgar untuk data tidak sensitif.
-- Aman dijalankan berulang kali.
-- =====================================================================

-- Izin dasar Data API (RLS tetap membatasi baris)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Semester aktif
insert into public.settings (key, value, description)
values ('current_semester', '2026/2027-Ganjil', 'Semester aktif (dipakai di Daftar Nilai)')
on conflict (key) do nothing;

-- Baca settings: semua pengguna login, kecuali URL presensi guru (admin & guru saja)
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings for select to authenticated
  using (
    case when key = 'teacher_attendance_url'
         then public.has_role('admin', 'guru')
         else true end
  );
