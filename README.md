# Si Pantas

Next.js 15 (App Router) · TypeScript · Tailwind · Supabase (Postgres + Auth + RLS) · Google Drive API · Recharts.

## Jalankan sekarang (Mode Demo)

```bash
npm install
cp .env.example .env.local      # NEXT_PUBLIC_DEMO_MODE=true sudah default
npm run dev                     # http://localhost:3000
```

Di halaman login pilih peran (Admin, Guru, BK, Pembina, Siswa/Ortu). Pemilih role juga ada di header
untuk menguji hak akses. Data adalah data dummy; upload file disimulasikan.

## Menuju Produksi

### 1. Supabase
1. Buat project di supabase.com.
2. SQL Editor → tempel & jalankan seluruh `supabase/schema.sql`.
   - Jika `schema.sql` versi lama sudah pernah dijalankan, jalankan **`supabase/patch-01.sql`** (sekali, aman diulang).
     Patch ini memberi izin tabel untuk pengguna login, menambah setting semester aktif, dan melonggarkan
     baca `settings` untuk data tidak sensitif.
3. Authentication → Providers: aktifkan Email dan (opsional) Google. Tambahkan Redirect URL
   `https://<domain-anda>/auth/callback` (dan `http://localhost:3000/auth/callback`).
4. Buat akun admin pertama: **Authentication → Users → Add user** (centang *Auto Confirm User*), lalu:
   ```sql
   insert into public.profiles (id, full_name, role)
   select id, 'Nama Kepala Sekolah', 'admin' from auth.users where email = 'email-anda@sekolah.sch.id'
   on conflict (id) do update set role = 'admin', full_name = excluded.full_name;
   ```
   (Bentuk `insert … on conflict` dipakai agar tetap berhasil walau profil belum terbentuk otomatis.)
   Akun lain tidak perlu dibuat di Supabase: admin cukup klik **Tambah User** di **Pengaturan & Manajemen User**
   (lihat langkah 6 — butuh `SUPABASE_SERVICE_ROLE_KEY`).
   Disarankan mematikan *Allow new users to sign up* (Authentication → Sign In / Providers).
5. Isi `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan set `NEXT_PUBLIC_DEMO_MODE=false`.
6. Untuk fitur **Tambah / Edit / Hapus User** dari aplikasi, isi juga `SUPABASE_SERVICE_ROLE_KEY`
   (Supabase → Project Settings → API → `service_role`). Key ini RAHASIA dan hanya dipakai di server:
   isi di Vercel saja, jangan beri awalan `NEXT_PUBLIC_`, jangan masuk GitHub. Setelah menambah variabel, **Redeploy**.
7. Nama sekolah bawaan di database lama masih nama lama: jalankan **`supabase/patch-02.sql`** sekali
   (atau ubah di Pengaturan → Identitas Sekolah).

### 2. Google Drive (Service Account)
1. Google Cloud Console → buat project → aktifkan **Google Drive API**.
2. IAM → Service Accounts → buat akun → Keys → buat key JSON.
3. Isi `GOOGLE_SERVICE_ACCOUNT_EMAIL` dan `GOOGLE_PRIVATE_KEY` (salin `private_key`, biarkan `\n` apa adanya).
4. Buat 4 folder di Drive (surat izin, program, pelanggaran, inklusi). Bagikan ke email service account sebagai **Editor**,
   lalu isi `GDRIVE_FOLDER_*` dengan ID folder.
5. **Penting:** service account tidak punya kuota penyimpanan di "My Drive" biasa. Gunakan **Shared Drive**
   (Google Workspace) dan tambahkan service account sebagai anggota, atau unggahan akan gagal dengan error kuota.

File di Drive **tidak dibuat publik**. Pengguna membukanya lewat `/api/gdrive-file/<id>?cat=<kategori>`
yang mengecek role (mis. `asesmen_inklusi` hanya admin & bk_inklusi).

### 3. Deploy ke Vercel
```bash
git init && git add . && git commit -m "Si Pantas"
git remote add origin <repo-github> && git push -u origin main
```
Import repo di vercel.com, lalu salin semua variabel `.env.example` ke Project Settings → Environment Variables.
Untuk `GOOGLE_PRIVATE_KEY`, tempel nilai dengan `\n` literal.

## Mengisi data awal (setelah login sebagai admin)

Semua dilakukan dari menu **Pengaturan & Manajemen User**, urut dari atas ke bawah:

1. **Identitas Sekolah**: nama sekolah dan semester aktif.
2. **Impor Data Siswa (CSV / Excel)**: unduh template (Excel atau CSV), isi (`nisn, nama, kelas, jk, kontak_ortu`, opsional `inklusi`), lalu impor.
   Kelas dibuat otomatis; NISN yang sudah ada diperbarui, bukan digandakan. Excel: file `.xlsx`, data di sheet pertama
   (format `.xls` lama harus disimpan ulang sebagai `.xlsx`). CSV mendukung pemisah koma maupun titik koma.
3. **Manajemen User**: **Tambah User** (nama, email, role, kata sandi — bisa dibuat acak), **Edit akun** (ganti email / atur ulang kata sandi),
   hapus akun, atur nama + NIP + role, dan untuk akun orang tua pilih siswa yang terhubung.
4. **Penugasan Guru**: tetapkan wali kelas dan guru mapel. Tanpa ini guru tidak bisa menyimpan absensi/nilai
   (RLS hanya mengizinkan kelas yang ditugaskan padanya).
5. **Ekskul** (menu Kegiatan Ekskul): tambah ekskul dan anggota; keaktifan (%) diisi per anggota.
6. **Program Sekolah**: tambah program dan unggah proposal/LPJ.

## Daftar Nilai: TP bertingkat

Setiap mata pelajaran punya kolom **TP1, TP2, … (1–12 kolom, atur dengan tombol − / + "Jumlah TP")**, lalu **UTS** dan **UAS**.
Nilai akhir = rata-rata TP × bobot TP + UTS × bobot UTS + UAS × bobot UAS (bobot diatur admin di Pengaturan).
TP yang dikosongkan **tidak dihitung 0** (rata-rata hanya dari TP yang sudah diisi), jadi guru bisa mengisi bertahap sepanjang semester.
Tombol − tidak bisa mengurangi TP yang sudah berisi nilai. Tekan **Enter** atau panah atas/bawah untuk pindah baris di kolom yang sama.
Nilai lama (satu nilai "Tugas") tetap aman dan tampil sebagai TP1. **Jalankan `supabase/patch-03.sql` sekali** di database yang sudah berjalan.

## Notifikasi (ikon lonceng)

Notifikasi dihitung langsung dari data (tanpa tabel tambahan) dan hilang sendiri begitu masalahnya selesai. Diperbarui saat login,
tiap 5 menit, saat tab kembali aktif, dan setelah ada data yang disimpan. Status "sudah dibaca" disimpan per akun di browser.

| Notifikasi | Admin | Guru | BK | Pembina | Ortu |
|---|:-:|:-:|:-:|:-:|:-:|
| Absensi hari ini belum diisi (hari kerja, mulai 07.00; guru: kelas yang diampu) | ✓ | ✓ | | | |
| Siswa Alpa ≥ 3 kali dalam 30 hari | ✓ | ✓ | | | |
| Pelanggaran baru 7 hari terakhir | ✓ | | ✓ | | |
| Program segera dimulai (≤ 7 hari) / segera berakhir (≤ 3 hari) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Program melewati tanggal selesai tapi masih "Berjalan" | ✓ | | | | |
| Siswa inklusi belum punya catatan PPI | ✓ | | ✓ | | |
| Akun orang tua belum terhubung / siswa tanpa kelas | ✓ | | | | |
| Ekskul tanpa anggota; ekskul tanpa pembina (admin); anggota keaktifan < 60% (pembina) | ✓ | | | ✓ | |
| Kehadiran anak hari ini selain "Hadir" | | | | | ✓ |

## Struktur

| Path | Isi |
|---|---|
| `supabase/schema.sql` | Tabel, trigger, fungsi RBAC, RLS, view `student_performance_index`, `settings` |
| `app/api/upload-gdrive/route.ts` | Upload PDF/JPG/PNG ke Drive (cek login, role, tipe, ukuran, magic bytes) |
| `app/api/gdrive-file/[id]/route.ts` | Proxy lihat file Drive dengan cek role |
| `app/(app)/*` | Halaman: dashboard, absensi, presensi-guru, nilai, program, ekskul, pelanggaran, inklusi, pengaturan |
| `lib/roles.ts` | Menu & hak akses per role (satu sumber kebenaran untuk sidebar dan guard halaman) |
| `lib/dummy-data.ts` | Data dummy + rumus indeks (sama dengan view SQL) |

## Catatan desain

- **Indeks Prestasi** = 40% akademik + 30% kehadiran + 20% ekskul + 10% disiplin (bobot dari tabel `settings`,
  dinormalisasi terhadap total bobot). Siswa tanpa ekskul mendapat 0% pada komponen ekskul; ubah dengan
  `coalesce(eks.v, <nilai>)` di view bila ingin kebijakan lain.
- **`average_score`** diisi *trigger*, bukan generated column, karena generated column tidak boleh membaca tabel
  `settings` (bobot nilai ingin bisa diubah admin).
- **View berjalan sebagai pemilik** agar guru bisa melihat total poin pelanggaran tanpa akses ke kronologi/bukti.
  Baris dibatasi: staf melihat semua, `siswa_ortu` hanya anaknya (`students.profile_id`).
- **Presensi Guru**: URL dibaca dari `settings.teacher_attendance_url` (RLS: admin & guru baca, hanya admin ubah),
  divalidasi `https://` di UI dan di trigger database. Bila situs presensi mengirim `X-Frame-Options`/`frame-ancestors`
  yang menolak embed, gunakan tombol **Buka di Tab Baru**. Jangan mempersempit `Permissions-Policy` di aplikasi ini,
  karena kamera/GPS didelegasikan ke iframe lewat atribut `allow`.
- **Batas upload 4 MB** karena body request fungsi serverless Vercel ±4,5 MB.
- **Ekspor PDF** memakai cetak browser (Simpan sebagai PDF) dengan gaya cetak khusus; CSV dibuat di sisi klien.
- **Mode demo vs produksi**: `NEXT_PUBLIC_DEMO_MODE=true` memakai `lib/dummy-data.ts`; `false` membaca/menulis Supabase
  lewat `lib/data.ts` (satu-satunya tempat query). Ubah variabel ini di Vercel lalu *Redeploy*.
- **Pengujian**: `supabase/schema.sql` diuji di Postgres lokal (48 pemeriksaan RLS, trigger, view). Alur UI diuji
  di mode demo untuk semua role. Query `lib/data.ts` ke Supabase sungguhan belum diuji dari lingkungan pengembangan.
