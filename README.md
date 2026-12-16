# SIM Sekolah Terpadu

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
3. Authentication → Providers: aktifkan Email dan (opsional) Google. Tambahkan Redirect URL
   `https://<domain-anda>/auth/callback` (dan `http://localhost:3000/auth/callback`).
4. Daftar/login sekali, lalu jadikan diri Anda admin:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'email-anda@sekolah.sch.id');
   ```
   Akun baru otomatis berperan `siswa_ortu`; admin menaikkan role lewat menu **Pengaturan & Manajemen User**.
5. Isi `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan set `NEXT_PUBLIC_DEMO_MODE=false`.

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
git init && git add . && git commit -m "SIM Sekolah"
git remote add origin <repo-github> && git push -u origin main
```
Import repo di vercel.com, lalu salin semua variabel `.env.example` ke Project Settings → Environment Variables.
Untuk `GOOGLE_PRIVATE_KEY`, tempel nilai dengan `\n` literal.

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
- Halaman masih memakai data dummy; langkah berikutnya adalah mengganti `lib/dummy-data.ts` dengan query ke
  Supabase (view `student_performance_index`, `class_performance_summary`).
