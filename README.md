# KelasKita LMS

> **"Belajar Lebih Seru, Terukur, dan Interaktif."**

KelasKita adalah Learning Management System (LMS) full-stack interaktif untuk Guru dan Siswa yang dibangun dengan **Next.js App Router, TypeScript, Tailwind CSS, dan Supabase (PostgreSQL + Auth + Storage + RLS)**.

---

## Fitur Utama

1. **Autentikasi & Keamanan Role (Supabase Auth + RLS)**
   - Login, Registrasi Siswa, Lupa Password, Reset Password, dan Logout.
   - Proteksi route berbasis sesi dan role (`guru` vs `siswa`) melalui Next.js Middleware & Row Level Security.
   - Registrasi publik hanya membentuk akun `siswa`. Akun `guru` diprovisioning melalui mekanisme admin/seed agar tidak dapat dieksploitasi saat registrasi.
2. **Dashboard Guru & Siswa**
   - Statistik real-time dari PostgreSQL, daftar tugas yang perlu diperiksa, grafik aktivitas mingguan, serta rekomendasi belajar & riwayat EXP untuk siswa.
3. **Manajemen Kelas (`classes`, `class_members`)**
   - Guru dapat membuat, mengubah, menghapus, dan menghasilkan kode kelas unik serta melihat daftar siswa terdaftar.
   - Siswa bergabung ke kelas melalui kode kelas yang divalidasi RPC `join_class_by_code`.
4. **Materi Pembelajaran (`materials`, `material_attachments`, Supabase Storage)**
   - Unggah lampiran file hingga 10 MB ke private bucket `material-attachments` dengan unduhan Signed URL.
   - Siswa dapat menandai materi selesai untuk memperoleh EXP secara idempoten.
5. **Video Pembelajaran (`videos`, `video_progress`, `video_notes`, `video_comments`)**
   - Mendukung YouTube Embed, file video Supabase Storage/URL MP4, dan Mode Presentasi Interaktif.
   - Daftar bab/timestamp, catatan pribadi per detik video, tanya jawab video, klaim EXP setelah progres minimal 80%, serta *Live Monitoring Tontonan Siswa* untuk guru.
6. **Tugas Bertahap Minimal Nilai 85 (`assignments`, `assignment_questions`, `assignment_submissions`, `assignment_answers`)**
   - Tipe soal Pilihan Ganda, Isian Singkat, dan Esai.
   - Kunci jawaban tidak pernah dikirim ke browser siswa; seluruh penilaian awal dan validasi pembukaan soal berikutnya (`>= 85`) diproses di server.
   - Guru dapat memantau progres per nomor soal siswa dan mengubah nilai + memberi feedback manual.
7. **Arena Quiz Game (`quiz_games`, `quiz_questions`, `quiz_attempts`, `quiz_attempt_answers`)**
   - Timer per soal, 3 nyawa, streak combo, power-up (`50:50`, `+10 detik`, `Hint`), rank `S/A/B/C`, dan kalkulasi skor/EXP sepenuhnya di server.
8. **Gamifikasi, Forum Diskusi & Notifikasi**
   - 5 Tingkatan Level (`0` s.d. `550+` EXP), 6 Lencana pencapaian, `exp_transactions` dengan `idempotency_key`, dan Leaderboard per kelas.
   - Forum diskusi per kelas dengan pengumuman resmi, pin postingan, balasan, dan pusat notifikasi.

---

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React
- **Backend & Validasi**: Next.js Server Actions, Route Handlers, Zod
- **Database, Auth & Storage**: Supabase PostgreSQL, `@supabase/ssr`, `@supabase/supabase-js`, Row Level Security (RLS), Supabase Storage
- **Deployment**: GitHub + Vercel + Supabase

---

## Instalasi & Menjalankan Secara Lokal

### 1. Clone & Instal Dependensi
```bash
npm install
```

### 2. Konfigurasi Environment Variables
Salin `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```
Isi variabel berikut dari **Supabase Dashboard → Project Settings → API**:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```
> **Penting:** Jangan pernah membocorkan `SUPABASE_SERVICE_ROLE_KEY` ke client atau menamainya dengan prefix `NEXT_PUBLIC_`.

### 3. Jalankan Migration Database di Supabase
Buka **Supabase Dashboard → SQL Editor** (atau gunakan Supabase CLI `supabase db push`), lalu jalankan secara berurutan:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_policies.sql`
3. `supabase/migrations/0003_storage_and_functions.sql`
4. `supabase/seed.sql` (untuk mengisi 6 lencana dasar)

### 4. Jalankan Seeding Data Demo (Opsional)
Siapkan environment variable `.env.local` lalu jalankan:
```bash
npx tsx --env-file=.env.local scripts/seed-demo.ts
```
Atau set `SEED_DEMO_PASSWORD` sebelum menjalankan script untuk menentukan kata sandi akun demo (`guru@kelaskita.id`, `siswa@kelaskita.id`, `dimas@kelaskita.id`, `siti@kelaskita.id`).

### 5. Membuat Akun Guru Secara Aman
Akun guru tidak dapat dibuat lewat halaman `/register`. Gunakan salah satu cara aman berikut:
- Melalui **Supabase Dashboard → Authentication → Users → Add User**, lalu jalankan SQL berikut di SQL Editor:
  ```sql
  UPDATE public.profiles SET role = 'guru' WHERE email = 'nama-guru@sekolah.sch.id';
  ```
- Atau melalui script admin server menggunakan `app_metadata: { provisioned_role: 'guru' }` seperti pada `scripts/seed-demo.ts`.

### 6. Jalankan Development Server
```bash
npm run dev
```
Buka `http://localhost:3000` di browser.

---

## Pengujian & Verifikasi
```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Deployment ke Vercel

1. Push seluruh kode ke repository **GitHub**.
2. Buka **Vercel → Add New Project** dan pilih repository GitHub tersebut.
3. Tambahkan Environment Variables di Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` (isi dengan domain produksi Vercel, mis. `https://kelaskita-lms.vercel.app`)
4. Pada **Supabase Dashboard → Authentication → URL Configuration**, tambahkan URL produksi Vercel dan `https://<domain>/api/auth/callback` ke daftar **Redirect URLs**.
5. Klik **Deploy**.
