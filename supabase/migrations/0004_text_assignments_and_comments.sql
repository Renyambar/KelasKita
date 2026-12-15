-- ============================================================================
-- KelasKita LMS — Migration 0004: Tugas Teks (Link Video + Komentar) & Quiz
-- ============================================================================

-- 1. Bedakan Tugas Teks ('task') dengan Quiz Bertahap ('quiz') pada tabel assignments.
--    Data lama otomatis bertipe 'quiz' agar langsung tampil di halaman Quiz.
ALTER TABLE public.assignments
  ADD COLUMN IF NOT EXISTS assignment_type text NOT NULL DEFAULT 'quiz'
    CHECK (assignment_type IN ('quiz', 'task')),
  ADD COLUMN IF NOT EXISTS exp_reward integer NOT NULL DEFAULT 30
    CHECK (exp_reward >= 0);

CREATE INDEX IF NOT EXISTS idx_assignments_type ON public.assignments(assignment_type);

-- 2. Tambahkan kolom pengumpulan link video & penilaian tugas teks pada assignment_submissions
ALTER TABLE public.assignment_submissions
  ADD COLUMN IF NOT EXISTS video_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS student_note text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS score integer CHECK (score IS NULL OR (score BETWEEN 0 AND 100)),
  ADD COLUMN IF NOT EXISTS feedback text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS graded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS graded_at timestamptz,
  ADD COLUMN IF NOT EXISTS exp_claimed boolean NOT NULL DEFAULT false;

-- 3. Tabel komentar pada pengumpulan tugas (Guru & Siswa pemilik pengumpulan dapat berkomentar)
CREATE TABLE IF NOT EXISTS public.assignment_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.assignment_submissions(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assignment_comments_submission_id
  ON public.assignment_comments(submission_id, created_at ASC);

DROP TRIGGER IF EXISTS trg_assignment_comments_updated_at ON public.assignment_comments;
CREATE TRIGGER trg_assignment_comments_updated_at
  BEFORE UPDATE ON public.assignment_comments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.assignment_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assignment_comments_select" ON public.assignment_comments;
CREATE POLICY "assignment_comments_select"
  ON public.assignment_comments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.assignment_submissions s
      JOIN public.assignments a ON a.id = s.assignment_id
      WHERE s.id = submission_id
        AND (s.student_id = auth.uid() OR public.is_teacher_of_class(a.class_id))
    )
  );

DROP POLICY IF EXISTS "assignment_comments_insert" ON public.assignment_comments;
CREATE POLICY "assignment_comments_insert"
  ON public.assignment_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.assignment_submissions s
      JOIN public.assignments a ON a.id = s.assignment_id
      WHERE s.id = submission_id
        AND (s.student_id = auth.uid() OR public.is_teacher_of_class(a.class_id))
    )
  );

DROP POLICY IF EXISTS "assignment_comments_delete" ON public.assignment_comments;
CREATE POLICY "assignment_comments_delete"
  ON public.assignment_comments FOR DELETE
  TO authenticated
  USING (
    author_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.assignment_submissions s
      JOIN public.assignments a ON a.id = s.assignment_id
      WHERE s.id = submission_id
        AND public.is_teacher_of_class(a.class_id)
    )
  );
