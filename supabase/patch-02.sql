-- ============================================================
-- Patch 02 — ganti nama sekolah menjadi UPTD SPF SD Negeri Garuda
-- Aman dijalankan berulang. Alternatif: ubah lewat Pengaturan → Identitas Sekolah.
-- ============================================================
insert into public.settings (key, value)
values ('school_name', 'UPTD SPF SD Negeri Garuda')
on conflict (key) do update set value = excluded.value;
