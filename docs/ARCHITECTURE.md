# Blueprint & Arsitektur Sistem — KelasKita LMS

> Dokumen ini merupakan hasil **Phase 1: Analisis dan Perencanaan** untuk migrasi aplikasi `kelaskita_website_pembelajaran_lms.html` ke arsitektur full-stack modern menggunakan **Next.js (App Router), TypeScript, Tailwind CSS, dan Supabase**.

---

## 1. Analisis Website Referensi (`kelaskita_website_pembelajaran_lms.html`)

### 1.1 Ringkasan Sistem Lama
Website referensi merupakan Single-Page Application (SPA) dalam satu file HTML (`3.078` baris) menggunakan vanilla JavaScript, Tailwind CDN, Font Awesome 6, dan `localStorage` (`STORAGE_KEY = 'kelaskita_lms_v5_db'`) sebagai basis data lokal.

### 1.2 Fitur & Alur Kerja yang Teridentifikasi
1. **Autentikasi & Demo Switcher**:
   - Login & Register (email, password, nama, pilihan role `siswa` / `guru`).
   - Quick login Demo Siswa (`siswa@kelaskita.id`) dan Demo Guru (`guru@kelaskita.id`).
   - Reset data demo.
   - *Catatan Keamanan Migrasi*: Pada versi full-stack, registrasi publik hanya menghasilkan role `siswa`. Akun `guru` harus diprovisioning melalui mekanisme admin / Supabase seed atau endpoint admin terproteksi agar tidak ada eskalasi hak akses.
2. **Shell & Navigasi**:
   - Sidebar desktop & drawer mobile responsif.
   - Topbar dengan filter kelas global (`Semua Kelas` / per kelas), badge Level & EXP siswa, serta info akun & role (`guru` bertema Indigo, `siswa` bertema Emerald).
   - Toast notification & Global Modal dialog.
3. **Dashboard (`renderOverviewTab`)**:
   - Banner sambutan berbeda untuk Guru (Panel Kendali Guru) dan Siswa (Progres Level & sisa EXP menuju level berikutnya).
   - 4 Kartu statistik (Video, Tugas, Quiz Game, Siswa Aktif).
   - Top Leaderboard Siswa & Video Pembelajaran Terbaru.
4. **Manajemen Kelas (`renderClassesTab`)**:
   - Guru membuat kelas baru (nama, deskripsi, kode kelas unik otomatis, gradient warna) & melihat daftar kelas.
   - Siswa bergabung ke kelas menggunakan kode kelas.
5. **Materi Pembelajaran (`renderMaterialsTab`)**:
   - Guru mengunggah materi (kelas, judul, kategori, konten ringkas, lampiran file).
   - Siswa membaca materi, mengunduh lampiran, dan menandai materi selesai untuk memperoleh `+20 EXP`.
6. **Video Pembelajaran (`renderVideosTab`)**:
   - Galeri video dengan filter kelas dan pencarian judul/kategori.
   - Guru menambahkan video (YouTube/URL eksternal, upload file video lokal, durasi, reward EXP, daftar bab/timestamp) serta memantau progres tontonan siswa lewat modal *Live Monitoring Tontonan Siswa*.
   - Pemutar 3 mode: YouTube Embed, HTML5 Video, dan Interactive Presentation Mode (slide, poin, subtitle, kontrol play/pause, scrubber, speed `1x`, `1.25x`, `1.5x`, `2x`).
   - Daftar Bab / Timestamp yang bisa diklik untuk melompat ke detik tertentu.
   - Catatan pribadi siswa per timestamp (`videoNotes`), tanya jawab video (`comments`), serta klaim EXP setelah progres ≥ 80% (atau selesai).
7. **Tugas Bertahap (`renderAssignmentsTab`)**:
   - Aturan utama: **Nilai kelulusan minimal per soal adalah 85 (`MIN_PASS_SCORE = 85`)**.
   - Tipe soal: `mcq` (Pilihan Ganda), `short` (Isian Singkat berbasis kata kunci), dan `essay` (Esai berbasis kata kunci / penilaian manual).
   - Siswa mengerjakan soal secara berurutan; soal berikutnya terkunci hingga soal sebelumnya meraih nilai ≥ 85.
   - Siswa dapat mengulang/revisi soal yang belum lulus dan memperoleh feedback + hint.
   - Setiap soal lulus memberi `expPerQuestion` (sekali klaim), dan menuntaskan seluruh soal memberi `completionBonusExp` (sekali klaim).
   - Guru memiliki *Live Progress Tracker* per nomor soal per siswa dan modal *Penilaian Manual* untuk mengubah skor serta memberi catatan feedback.
8. **Arena Quiz Game (`renderQuizGameTab`)**:
   - Lobi game dengan kartu bergradien, papan skor tertinggi, dan form pembuatan game baru oleh guru.
   - Gameplay interaktif: timer per soal (`timePerQuestion`), 3 nyawa (`lives`), streak combo bonus, skor berbasis sisa waktu & streak, dan 3 Power-Up sekali pakai (`50:50`, `+10d`, `Hint`).
   - Hasil akhir: Skor, Akurasi (%), Max Streak, Rank (`S` ≥ 90%, `A` ≥ 75%, `B` ≥ 50%, `C` < 50%), serta pemberian EXP proporsional akurasi.
9. **Forum Diskusi (`renderForumTab`)**:
   - Topik diskusi per kelas, balasan berantai, serta fitur sematkan (*Pin*) oleh guru. Siswa mendapat `+10 EXP` saat membuat topik.
10. **Gamifikasi & Leaderboard (`renderProfileTab` & `awardExp`)**:
    - 5 Level (`Pemula Semangat` 0, `Penjelajah Ilmu` 100, `Bintang Kelas` 200, `Ahli Strategi` 350, `Master KelasKita` 550).
    - 6 Lencana (`Lulus Sempurna ≥85`, `Penakluk Tugas`, `Raja Quiz Game`, `Streak Master`, `Penonton Tekun`, `Aktif Berdiskusi`).
    - Riwayat perolehan EXP (`expHistory`) dan Leaderboard siswa.

### 1.3 Data pada Sistem Lama & Kelemahan yang Dimigrasi
- Seluruh data sebelumnya disimpan dalam 1 objek JSON di `localStorage` tanpa enkripsi password, tanpa validasi server, tanpa proteksi kunci jawaban (kunci jawaban & skor dikirim/dihitung di browser), dan tanpa dukungan multi-user terpusat.

---

## 2. Arsitektur Sistem Baru

```
[ Browser / Client (Next.js App Router + React + Tailwind + Lucide) ]
   │
   ├── Auth & Session: @supabase/ssr (HTTP-only cookies + Middleware route guard)
   ├── Server Components: Initial data fetch terotorisasi RLS
   ├── Server Actions & Route Handlers (/api/*):
   │     ├── Validasi Zod + Auth Check + Role Check
   │     ├── Penilaian Tugas Bertahap (Kunci jawaban tetap di server!)
   │     ├── Perhitungan Skor & Reward Quiz Game (Anti-tamper server-side)
   │     ├── Transaksi EXP Idempoten (exp_transactions + trigger/RPC)
   │     └── Upload/Download File aman via Supabase Storage Signed URLs
   │
[ Supabase Platform ]
   ├── Supabase Auth (Email/Password, Reset Password, Metadata Role)
   ├── PostgreSQL + Row Level Security (21 Tabel Relasional + Indexes + Triggers)
   └── Supabase Storage (Buckets: material-attachments, video-files, avatars)
```

### Keputusan Teknis Penting
1. **Keamanan Role Guru**: Registrasi publik melalui `/register` selalu menetapkan role `siswa`. Akun `guru` dibuat melalui admin provisioning (`supabase/seed.sql`, Supabase Dashboard, atau CLI/script admin dengan `SUPABASE_SERVICE_ROLE_KEY`).
2. **Proteksi Kunci Jawaban**: Kolom `correct_answer`, `grading_keywords`, dan `correct_option_index` hanya boleh dibaca oleh `guru` pemilik kelas melalui RLS atau dipisahkan/disaring di server service sebelum dikirim ke browser siswa.
3. **Server-Side Gatekeeper Tugas Bertahap**: Validasi apakah soal `N` sudah terbuka dilakukan di PostgreSQL / Server Action berdasarkan status `passed = true (score >= 85)` pada soal `N - 1`.
4. **Idempotency Gamifikasi**: Tabel `exp_transactions` memiliki `idempotency_key` unik (contoh: `material:${userId}:${materialId}`, `asg_q:${userId}:${questionId}`, `asg_bonus:${userId}:${assignmentId}`, `video:${userId}:${videoId}`) agar klaim EXP tidak pernah ganda.
5. **Pengayaan Fitur Baru (Sesuai Master Prompt)**:
   - **Modul Notifikasi (`notifications`)**: Notifikasi tugas baru, materi baru, video baru, hasil penilaian/feedback guru, balasan forum, dan pencapaian level/badge.
   - **Pagination & State UI Lengkap**: Pagination tabel/daftar, Skeleton loading, Empty state, Error state, Form validation Zod, dan Konfirmasi dialog.

---

## 3. Database Schema (21 Tabel PostgreSQL)

### A. User dan Kelas
1. `profiles` (`id` PK FK auth.users, `email`, `full_name`, `role` ['guru','siswa'], `avatar_url`, `total_exp`, `current_level`, `max_streak`, `created_at`, `updated_at`)
2. `classes` (`id` PK UUID, `name`, `code` UNIQUE, `description`, `color_gradient`, `teacher_id` FK profiles, `created_at`, `updated_at`)
3. `class_members` (`id` PK UUID, `class_id` FK classes, `student_id` FK profiles, `joined_at`, UNIQUE(`class_id`, `student_id`))

### B. Pembelajaran
4. `materials` (`id` PK UUID, `class_id` FK classes, `title`, `category`, `content`, `exp_reward`, `created_by` FK profiles, `created_at`, `updated_at`)
5. `material_attachments` (`id` PK UUID, `material_id` FK materials, `file_name`, `file_path`, `file_size`, `mime_type`, `uploaded_by` FK profiles, `created_at`)
   *(Ditambah `material_completions` / pelacakan selesai melalui status terstruktur atau tabel/relasi selesai; untuk menjaga 21 tabel inti + tracking bersih, status selesai materi dicatat via `exp_transactions` idempotency_key atau `material_completions`? Catatan: Blueprint menyebutkan 21 tabel utama; agar tracking selesai materi tanpa duplikasi dan terindeks rapi, kita dapat menyimpan `material_completions` atau memverifikasi `exp_transactions` + `material_progress` — kita gunakan 21 tabel inti sesuai daftar + `material_completions` & `video_notes` & `video_comments` sebagai tabel pendukung jika diperlukan, atau satukan dengan jelas. Mari pastikan ke-21 tabel wajib ada semua dengan nama persis!)*
6. `videos` (`id` PK UUID, `class_id` FK classes, `title`, `category`, `description`, `source_type` ['youtube','video','interactive'], `source_url`, `duration_seconds`, `exp_reward`, `gradient`, `chapters` JSONB, `created_by` FK profiles, `created_at`, `updated_at`)
7. `video_progress` (`id` PK UUID, `video_id` FK videos, `student_id` FK profiles, `watched_seconds`, `progress_percent`, `is_completed`, `exp_claimed`, `last_watched_at`, `completed_at`, `created_at`, `updated_at`, UNIQUE(`video_id`, `student_id`))

### C. Tugas Bertahap
8. `assignments` (`id` PK UUID, `class_id` FK classes, `title`, `description`, `due_date`, `passing_score` DEFAULT 85, `exp_per_question`, `completion_bonus_exp`, `created_by` FK profiles, `created_at`, `updated_at`)
9. `assignment_questions` (`id` PK UUID, `assignment_id` FK assignments, `question_order`, `question_type` ['mcq','short','essay'], `prompt`, `options` JSONB, `correct_answer`, `grading_keywords` TEXT[], `hint`, `created_at`, `updated_at`, UNIQUE(`assignment_id`, `question_order`))
10. `assignment_submissions` (`id` PK UUID, `assignment_id` FK assignments, `student_id` FK profiles, `status` ['in_progress','completed'], `completed_all`, `bonus_claimed`, `highest_unlocked_order`, `submitted_at`, `created_at`, `updated_at`, UNIQUE(`assignment_id`, `student_id`))
11. `assignment_answers` (`id` PK UUID, `submission_id` FK assignment_submissions, `question_id` FK assignment_questions, `student_id` FK profiles, `answer_text`, `score`, `is_passed`, `attempts_count`, `exp_claimed`, `feedback`, `graded_by` FK profiles, `graded_at`, `created_at`, `updated_at`, UNIQUE(`submission_id`, `question_id`))

### D. Quiz Game
12. `quiz_games` (`id` PK UUID, `class_id` FK classes, `title`, `category`, `difficulty`, `time_per_question`, `exp_reward`, `gradient`, `created_by` FK profiles, `created_at`, `updated_at`)
13. `quiz_questions` (`id` PK UUID, `game_id` FK quiz_games, `question_order`, `prompt`, `options` JSONB, `correct_option_index`, `hint`, `created_at`, `updated_at`)
14. `quiz_attempts` (`id` PK UUID, `game_id` FK quiz_games, `student_id` FK profiles, `status` ['in_progress','finished'], `lives_remaining`, `current_streak`, `max_streak`, `score`, `accuracy`, `rank` ['S','A','B','C'], `powerups_used` JSONB, `exp_awarded`, `started_at`, `finished_at`, `created_at`, `updated_at`)
15. `quiz_attempt_answers` (`id` PK UUID, `attempt_id` FK quiz_attempts, `question_id` FK quiz_questions, `selected_option_index`, `is_correct`, `time_taken_seconds`, `points_earned`, `created_at`, UNIQUE(`attempt_id`, `question_id`))

### E. Forum Diskusi
16. `forum_posts` (`id` PK UUID, `class_id` FK classes, `author_id` FK profiles, `title`, `content`, `is_pinned`, `is_announcement`, `created_at`, `updated_at`)
17. `forum_replies` (`id` PK UUID, `post_id` FK forum_posts, `author_id` FK profiles, `content`, `created_at`, `updated_at`)

### F. Gamifikasi
18. `exp_transactions` (`id` PK UUID, `user_id` FK profiles, `amount`, `reason`, `source_type`, `source_id`, `idempotency_key` UNIQUE, `created_at`)
19. `badges` (`id` PK UUID, `code` UNIQUE, `name`, `description`, `icon`, `color_class`, `created_at`)
20. `user_badges` (`id` PK UUID, `user_id` FK profiles, `badge_id` FK badges, `earned_at`, UNIQUE(`user_id`, `badge_id`))

### G. Notifikasi
21. `notifications` (`id` PK UUID, `user_id` FK profiles, `type`, `title`, `message`, `link_url`, `is_read`, `created_at`)

*(Catatan: Untuk catatan video siswa & tanya jawab video dari HTML referensi, ditambahkan tabel pendukung `video_notes`, `video_comments`, dan `material_completions` agar seluruh fitur video & materi 100% relasional tanpa JSON blob!)*

---

## 4. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    profiles ||--o{ classes : "teaches"
    profiles ||--o{ class_members : "enrolls"
    classes ||--o{ class_members : "has"
    classes ||--o{ materials : "contains"
    materials ||--o{ material_attachments : "has"
    classes ||--o{ videos : "contains"
    videos ||--o{ video_progress : "tracks"
    classes ||--o{ assignments : "has"
    assignments ||--o{ assignment_questions : "contains"
    assignments ||--o{ assignment_submissions : "receives"
    assignment_submissions ||--o{ assignment_answers : "contains"
    assignment_questions ||--o{ assignment_answers : "answered_by"
    classes ||--o{ quiz_games : "hosts"
    quiz_games ||--o{ quiz_questions : "contains"
    quiz_games ||--o{ quiz_attempts : "played_in"
    quiz_attempts ||--o{ quiz_attempt_answers : "records"
    classes ||--o{ forum_posts : "has"
    forum_posts ||--o{ forum_replies : "has"
    profiles ||--o{ exp_transactions : "earns"
    badges ||--o{ user_badges : "awarded_as"
    profiles ||--o{ user_badges : "unlocks"
    profiles ||--o{ notifications : "receives"
```

---

## 5. Rencana Migrasi Fitur (Lama → Baru)

| Fitur di HTML Lama | Implementasi Arsitektur Baru |
|---|---|
| `localStorage` (`kelaskita_lms_v5_db`) | PostgreSQL Supabase (21+ tabel relasional + RLS) |
| Login/Register plaintext & role bebas | Supabase Auth + Zod + proteksi role guru (admin provisioned) |
| `joinedClasses` array di user | Tabel relasi many-to-many `class_members` + join by code Server Action |
| `attachmentContent` string teks | Supabase Storage (`material-attachments`) + metadata di `material_attachments` |
| Video 3-Mode + Chapters + Notes + Comments | `videos`, `video_progress`, `video_notes`, `video_comments` + validasi progres server |
| Tugas Bertahap `MIN_PASS_SCORE = 85` | `assignments`, `assignment_questions`, `assignment_submissions`, `assignment_answers` + penilaian server & kunci jawaban tersembunyi |
| Arena Quiz Game (3 nyawa, streak, power-up) | `quiz_games`, `quiz_questions`, `quiz_attempts`, `quiz_attempt_answers` + validasi jawaban & skor di server |
| `awardExp` langsung ke array | `exp_transactions` dengan `idempotency_key` + sinkronisasi atomik `total_exp` & `current_level` + evaluasi `user_badges` |
| Forum Diskusi + Pin | `forum_posts` + `forum_replies` + pin/announcement/moderasi guru |
| Toast lokal saja | Toast UI + Notifikasi persisten di tabel `notifications` |

---

## 6. Struktur Folder Proyek

```text
C:\Users\Lenovo\Downloads\KELAS KITA\
├── docs/
│   └── ARCHITECTURE.md
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql
│   │   ├── 0002_rls_policies.sql
│   │   └── 0003_storage_and_functions.sql
│   └── seed.sql
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── reset-password/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── classes/page.tsx
│   │   │   ├── classes/[id]/page.tsx
│   │   │   ├── materials/page.tsx
│   │   │   ├── videos/page.tsx
│   │   │   ├── videos/[id]/page.tsx
│   │   │   ├── assignments/page.tsx
│   │   │   ├── assignments/[id]/page.tsx
│   │   │   ├── quiz/page.tsx
│   │   │   ├── quiz/[id]/page.tsx
│   │   │   ├── forum/page.tsx
│   │   │   ├── leaderboard/page.tsx
│   │   │   ├── profile/page.tsx
│   │   │   └── notifications/page.tsx
│   │   ├── api/
│   │   │   ├── auth/callback/route.ts
│   │   │   └── health/route.ts
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── dashboard/
│   │   ├── classes/
│   │   ├── materials/
│   │   ├── videos/
│   │   ├── assignments/
│   │   ├── quiz/
│   │   ├── forum/
│   │   ├── notifications/
│   │   └── gamification/
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts
│   │   │   ├── server.ts
│   │   │   ├── admin.ts
│   │   │   └── middleware.ts
│   │   ├── validations/
│   │   ├── constants/
│   │   └── utils/
│   ├── services/
│   │   ├── class.service.ts
│   │   ├── material.service.ts
│   │   ├── video.service.ts
│   │   ├── assignment.service.ts
│   │   ├── quiz.service.ts
│   │   ├── forum.service.ts
│   │   ├── notification.service.ts
│   │   └── gamification.service.ts
│   ├── types/
│   │   ├── database.types.ts
│   │   └── index.ts
│   └── hooks/
├── .env.example
├── next.config.ts
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

---

## 7. Daftar Pekerjaan per Fase

- **Phase 1**: Analisis referensi, arsitektur, skema DB, ERD, rencana migrasi, struktur folder *(Selesai)*.
- **Phase 2**: Inisialisasi Next.js App Router, TypeScript, Tailwind CSS, komponen UI reusable, layout dashboard, dan klien Supabase SSR.
- **Phase 3**: Migration SQL (21+ tabel, FK, index, trigger, RLS, Storage bucket), Auth (login, register siswa, forgot/reset password, logout), dan middleware proteksi route & role.
- **Phase 4**: Core LMS — Dashboard Guru & Siswa, Manajemen Kelas (`class_members`), Materi + Supabase Storage, Video 3-Mode + progress tracker + catatan/komentar, Tugas Bertahap (minimal 85, server gatekeeper, penilaian manual guru).
- **Phase 5**: Gamifikasi — Quiz Game (timer, 3 nyawa, streak, power-up, server scoring), `exp_transactions` idempoten, Level 1–5, 6 Badges, dan Leaderboard per kelas.
- **Phase 6**: Forum Diskusi (post, reply, pin/announcement, moderasi guru) & Sistem Notifikasi terpusat.
- **Phase 7**: Testing & Optimization — TypeScript check, Next.js production build, unit testing logika penilaian & gamifikasi, serta responsivitas mobile/desktop.
- **Phase 8**: Deployment prep — `.env.example`, `supabase/seed.sql`, script seeding admin, dan `README.md` lengkap untuk GitHub, Supabase, dan Vercel.
