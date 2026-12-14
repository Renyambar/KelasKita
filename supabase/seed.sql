-- ============================================================================
-- KelasKita LMS — Seed Data Dasar (6 Lencana Resmi)
-- Untuk membuat akun demo Guru & Siswa + kelas/materi/video/tugas/quiz,
-- jalankan script: npx tsx scripts/seed-demo.ts
-- ============================================================================

INSERT INTO public.badges (code, name, description, icon, color_class)
VALUES
  (
    'lulus-sempurna',
    'Lulus Sempurna >=85',
    'Mencapai nilai >= 85 pada soal Tugas Bertahap',
    'award',
    'bg-emerald-100 text-emerald-700'
  ),
  (
    'penakluk-tugas',
    'Penakluk Tugas',
    'Menyelesaikan seluruh soal dalam 1 Tugas Bertahap',
    'trophy',
    'bg-indigo-100 text-indigo-700'
  ),
  (
    'raja-quiz-game',
    'Raja Quiz Game',
    'Meraih Akurasi >= 80% atau Rank S di Quiz Game',
    'crown',
    'bg-amber-100 text-amber-700'
  ),
  (
    'streak-master',
    'Streak Master',
    'Mencapai Streak Combo >= 3x di Quiz Game',
    'flame',
    'bg-rose-100 text-rose-700'
  ),
  (
    'penonton-tekun',
    'Penonton Tekun',
    'Menyelesaikan minimal 1 Video Pembelajaran',
    'play',
    'bg-violet-100 text-violet-700'
  ),
  (
    'aktif-berdiskusi',
    'Aktif Berdiskusi',
    'Berpartisipasi di Forum Diskusi Kelas',
    'comments',
    'bg-sky-100 text-sky-700'
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  color_class = EXCLUDED.color_class;
