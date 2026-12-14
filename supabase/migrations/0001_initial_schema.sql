-- ============================================================================
-- KelasKita LMS — Migration 0001: Initial Relational Schema (21 Core Tables + Support)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function untuk memperbarui kolom updated_at otomatis
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- A. USER DAN KELAS
-- ============================================================================

-- 1. profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'siswa' CHECK (role IN ('guru', 'siswa')),
  avatar_url text,
  total_exp integer NOT NULL DEFAULT 0 CHECK (total_exp >= 0),
  current_level integer NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 5),
  max_streak integer NOT NULL DEFAULT 0 CHECK (max_streak >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_total_exp ON public.profiles(total_exp DESC);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. classes
CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  color_gradient text NOT NULL DEFAULT 'from-indigo-600 to-blue-600',
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_classes_teacher_id ON public.classes(teacher_id);
CREATE INDEX idx_classes_code ON public.classes(code);

CREATE TRIGGER trg_classes_updated_at
  BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. class_members (relasi many-to-many siswa <-> kelas)
CREATE TABLE public.class_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, student_id)
);

CREATE INDEX idx_class_members_class_id ON public.class_members(class_id);
CREATE INDEX idx_class_members_student_id ON public.class_members(student_id);

-- ============================================================================
-- B. PEMBELAJARAN (MATERI & VIDEO)
-- ============================================================================

-- 4. materials
CREATE TABLE public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Materi',
  content text NOT NULL,
  exp_reward integer NOT NULL DEFAULT 20 CHECK (exp_reward >= 0),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_materials_class_id ON public.materials(class_id);
CREATE INDEX idx_materials_created_at ON public.materials(created_at DESC);

CREATE TRIGGER trg_materials_updated_at
  BEFORE UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. material_attachments (metadata file di Supabase Storage)
CREATE TABLE public.material_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  mime_type text NOT NULL DEFAULT 'application/octet-stream',
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_material_attachments_material_id ON public.material_attachments(material_id);

-- Tabel pendukung relasional: material_completions
CREATE TABLE public.material_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (material_id, student_id)
);

CREATE INDEX idx_material_completions_student_id ON public.material_completions(student_id);

-- 6. videos
CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Video',
  description text NOT NULL DEFAULT '',
  source_type text NOT NULL DEFAULT 'youtube' CHECK (source_type IN ('youtube', 'video', 'interactive')),
  source_url text NOT NULL DEFAULT '',
  duration_seconds integer NOT NULL DEFAULT 60 CHECK (duration_seconds > 0),
  exp_reward integer NOT NULL DEFAULT 25 CHECK (exp_reward >= 0),
  gradient text NOT NULL DEFAULT 'from-indigo-600 via-violet-600 to-purple-700',
  chapters jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_videos_class_id ON public.videos(class_id);
CREATE INDEX idx_videos_created_at ON public.videos(created_at DESC);

CREATE TRIGGER trg_videos_updated_at
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. video_progress
CREATE TABLE public.video_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  watched_seconds integer NOT NULL DEFAULT 0 CHECK (watched_seconds >= 0),
  progress_percent integer NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  is_completed boolean NOT NULL DEFAULT false,
  exp_claimed boolean NOT NULL DEFAULT false,
  last_watched_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (video_id, student_id)
);

CREATE INDEX idx_video_progress_video_id ON public.video_progress(video_id);
CREATE INDEX idx_video_progress_student_id ON public.video_progress(student_id);

CREATE TRIGGER trg_video_progress_updated_at
  BEFORE UPDATE ON public.video_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Tabel pendukung relasional: video_notes & video_comments
CREATE TABLE public.video_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  timestamp_seconds integer NOT NULL DEFAULT 0 CHECK (timestamp_seconds >= 0),
  note_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_video_notes_video_student ON public.video_notes(video_id, student_id);

CREATE TRIGGER trg_video_notes_updated_at
  BEFORE UPDATE ON public.video_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.video_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_video_comments_video_id ON public.video_comments(video_id);

CREATE TRIGGER trg_video_comments_updated_at
  BEFORE UPDATE ON public.video_comments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- C. TUGAS BERTAHAP (MINIMAL NILAI KELULUSAN 85)
-- ============================================================================

-- 8. assignments
CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  due_date timestamptz,
  passing_score integer NOT NULL DEFAULT 85 CHECK (passing_score BETWEEN 1 AND 100),
  exp_per_question integer NOT NULL DEFAULT 20 CHECK (exp_per_question >= 0),
  completion_bonus_exp integer NOT NULL DEFAULT 30 CHECK (completion_bonus_exp >= 0),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_assignments_class_id ON public.assignments(class_id);

CREATE TRIGGER trg_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. assignment_questions
CREATE TABLE public.assignment_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  question_order integer NOT NULL CHECK (question_order >= 1),
  question_type text NOT NULL CHECK (question_type IN ('mcq', 'short', 'essay')),
  prompt text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_answer text NOT NULL DEFAULT '',
  grading_keywords text[] NOT NULL DEFAULT '{}'::text[],
  hint text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, question_order)
);

CREATE INDEX idx_assignment_questions_assignment_id ON public.assignment_questions(assignment_id);

CREATE TRIGGER trg_assignment_questions_updated_at
  BEFORE UPDATE ON public.assignment_questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. assignment_submissions
CREATE TABLE public.assignment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  completed_all boolean NOT NULL DEFAULT false,
  bonus_claimed boolean NOT NULL DEFAULT false,
  highest_unlocked_order integer NOT NULL DEFAULT 1 CHECK (highest_unlocked_order >= 1),
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);

CREATE INDEX idx_assignment_submissions_assignment_id ON public.assignment_submissions(assignment_id);
CREATE INDEX idx_assignment_submissions_student_id ON public.assignment_submissions(student_id);

CREATE TRIGGER trg_assignment_submissions_updated_at
  BEFORE UPDATE ON public.assignment_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. assignment_answers
CREATE TABLE public.assignment_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.assignment_submissions(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.assignment_questions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  answer_text text NOT NULL,
  score integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  is_passed boolean NOT NULL DEFAULT false,
  attempts_count integer NOT NULL DEFAULT 1 CHECK (attempts_count >= 1),
  exp_claimed boolean NOT NULL DEFAULT false,
  feedback text NOT NULL DEFAULT '',
  graded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  graded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, question_id)
);

CREATE INDEX idx_assignment_answers_submission_id ON public.assignment_answers(submission_id);
CREATE INDEX idx_assignment_answers_student_id ON public.assignment_answers(student_id);

CREATE TRIGGER trg_assignment_answers_updated_at
  BEFORE UPDATE ON public.assignment_answers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- D. QUIZ GAME
-- ============================================================================

-- 12. quiz_games
CREATE TABLE public.quiz_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Umum',
  difficulty text NOT NULL DEFAULT 'Menengah' CHECK (difficulty IN ('Mudah', 'Menengah', 'Sulit', 'Kustom')),
  time_per_question integer NOT NULL DEFAULT 20 CHECK (time_per_question BETWEEN 5 AND 120),
  exp_reward integer NOT NULL DEFAULT 35 CHECK (exp_reward >= 0),
  gradient text NOT NULL DEFAULT 'from-indigo-600 via-purple-600 to-fuchsia-600',
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_quiz_games_class_id ON public.quiz_games(class_id);

CREATE TRIGGER trg_quiz_games_updated_at
  BEFORE UPDATE ON public.quiz_games
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. quiz_questions
CREATE TABLE public.quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.quiz_games(id) ON DELETE CASCADE,
  question_order integer NOT NULL CHECK (question_order >= 1),
  prompt text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_option_index integer NOT NULL CHECK (correct_option_index >= 0),
  hint text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game_id, question_order)
);

CREATE INDEX idx_quiz_questions_game_id ON public.quiz_questions(game_id);

CREATE TRIGGER trg_quiz_questions_updated_at
  BEFORE UPDATE ON public.quiz_questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. quiz_attempts
CREATE TABLE public.quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.quiz_games(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'finished')),
  lives_remaining integer NOT NULL DEFAULT 3 CHECK (lives_remaining BETWEEN 0 AND 3),
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  max_streak integer NOT NULL DEFAULT 0 CHECK (max_streak >= 0),
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  accuracy integer NOT NULL DEFAULT 0 CHECK (accuracy BETWEEN 0 AND 100),
  rank text CHECK (rank IN ('S', 'A', 'B', 'C')),
  powerups_used jsonb NOT NULL DEFAULT '{"fifty": false, "extraTime": false, "hint": false}'::jsonb,
  exp_awarded integer NOT NULL DEFAULT 0 CHECK (exp_awarded >= 0),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_quiz_attempts_game_id ON public.quiz_attempts(game_id);
CREATE INDEX idx_quiz_attempts_student_id ON public.quiz_attempts(student_id);
CREATE INDEX idx_quiz_attempts_score ON public.quiz_attempts(score DESC);

CREATE TRIGGER trg_quiz_attempts_updated_at
  BEFORE UPDATE ON public.quiz_attempts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 15. quiz_attempt_answers
CREATE TABLE public.quiz_attempt_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  selected_option_index integer NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  time_taken_seconds integer NOT NULL DEFAULT 0 CHECK (time_taken_seconds >= 0),
  points_earned integer NOT NULL DEFAULT 0 CHECK (points_earned >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

CREATE INDEX idx_quiz_attempt_answers_attempt_id ON public.quiz_attempt_answers(attempt_id);

-- ============================================================================
-- E. FORUM DISKUSI
-- ============================================================================

-- 16. forum_posts
CREATE TABLE public.forum_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  is_announcement boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_forum_posts_class_id ON public.forum_posts(class_id);
CREATE INDEX idx_forum_posts_pinned_created ON public.forum_posts(is_pinned DESC, created_at DESC);

CREATE TRIGGER trg_forum_posts_updated_at
  BEFORE UPDATE ON public.forum_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 17. forum_replies
CREATE TABLE public.forum_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_forum_replies_post_id ON public.forum_replies(post_id);

CREATE TRIGGER trg_forum_replies_updated_at
  BEFORE UPDATE ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- F. GAMIFIKASI
-- ============================================================================

-- 18. exp_transactions (dengan idempotency_key unik)
CREATE TABLE public.exp_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount > 0),
  reason text NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('material', 'video', 'assignment_question', 'assignment_bonus', 'quiz_game', 'forum', 'orientation', 'admin')),
  source_id text,
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_exp_transactions_user_id ON public.exp_transactions(user_id, created_at DESC);

-- 19. badges
CREATE TABLE public.badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL DEFAULT 'award',
  color_class text NOT NULL DEFAULT 'bg-indigo-100 text-indigo-700',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 20. user_badges
CREATE TABLE public.user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_id)
);

CREATE INDEX idx_user_badges_user_id ON public.user_badges(user_id);

-- ============================================================================
-- G. NOTIFIKASI
-- ============================================================================

-- 21. notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('assignment', 'material', 'video', 'deadline', 'grade', 'feedback', 'forum_reply', 'gamification', 'announcement')),
  title text NOT NULL,
  message text NOT NULL,
  link_url text NOT NULL DEFAULT '/dashboard',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
