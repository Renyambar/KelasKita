-- ============================================================================
-- KelasKita LMS — Migration 0002: Row Level Security (RLS) & Column Protection
-- ============================================================================

-- Security Helper Functions (SECURITY DEFINER agar bebas infinite recursion)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_of_class(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classes
    WHERE id = p_class_id AND teacher_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_member_of_class(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.class_members
    WHERE class_id = p_class_id AND student_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_class_access(p_class_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_teacher_of_class(p_class_id) OR public.is_member_of_class(p_class_id);
$$;

CREATE OR REPLACE FUNCTION public.shares_class_with_user(p_target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_target_user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.classes c
    LEFT JOIN public.class_members cm_me ON cm_me.class_id = c.id AND cm_me.student_id = auth.uid()
    LEFT JOIN public.class_members cm_target ON cm_target.class_id = c.id AND cm_target.student_id = p_target_user_id
    WHERE (c.teacher_id = auth.uid() OR cm_me.id IS NOT NULL)
      AND (c.teacher_id = p_target_user_id OR cm_target.id IS NOT NULL)
  );
$$;

-- Aktifkan RLS di semua tabel
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempt_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- POLICIES: PROFILES
-- ============================================================================
CREATE POLICY "profiles_select_class_peers"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.shares_class_with_user(id));

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Trigger mencegah user mengubah role, total_exp, current_level, max_streak sendiri via client
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND current_setting('role', true) <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.total_exp IS DISTINCT FROM OLD.total_exp
       OR NEW.current_level IS DISTINCT FROM OLD.current_level
       OR NEW.max_streak IS DISTINCT FROM OLD.max_streak THEN
      RAISE EXCEPTION 'Tidak diizinkan mengubah role atau statistik gamifikasi secara langsung.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_sensitive_columns();

-- ============================================================================
-- POLICIES: CLASSES & CLASS_MEMBERS
-- ============================================================================
CREATE POLICY "classes_select_accessible"
  ON public.classes FOR SELECT
  TO authenticated
  USING (teacher_id = auth.uid() OR public.has_class_access(id));

CREATE POLICY "classes_insert_teacher"
  ON public.classes FOR INSERT
  TO authenticated
  WITH CHECK (teacher_id = auth.uid() AND public.current_user_role() = 'guru');

CREATE POLICY "classes_update_teacher"
  ON public.classes FOR UPDATE
  TO authenticated
  USING (teacher_id = auth.uid() AND public.current_user_role() = 'guru')
  WITH CHECK (teacher_id = auth.uid() AND public.current_user_role() = 'guru');

CREATE POLICY "classes_delete_teacher"
  ON public.classes FOR DELETE
  TO authenticated
  USING (teacher_id = auth.uid() AND public.current_user_role() = 'guru');

CREATE POLICY "class_members_select_member_or_teacher"
  ON public.class_members FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR public.is_teacher_of_class(class_id));

-- Siswa tidak boleh INSERT langsung ke class_members tanpa validasi kode kelas (pakai RPC join_class_by_code)
CREATE POLICY "class_members_delete_self_or_teacher"
  ON public.class_members FOR DELETE
  TO authenticated
  USING (student_id = auth.uid() OR public.is_teacher_of_class(class_id));

-- ============================================================================
-- POLICIES: MATERIALS, ATTACHMENTS & COMPLETIONS
-- ============================================================================
CREATE POLICY "materials_select_access"
  ON public.materials FOR SELECT
  TO authenticated
  USING (public.has_class_access(class_id));

CREATE POLICY "materials_manage_teacher"
  ON public.materials FOR ALL
  TO authenticated
  USING (public.is_teacher_of_class(class_id))
  WITH CHECK (public.is_teacher_of_class(class_id) AND created_by = auth.uid());

CREATE POLICY "material_attachments_select"
  ON public.material_attachments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.materials m
      WHERE m.id = material_id AND public.has_class_access(m.class_id)
    )
  );

CREATE POLICY "material_attachments_manage_teacher"
  ON public.material_attachments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.materials m
      WHERE m.id = material_id AND public.is_teacher_of_class(m.class_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.materials m
      WHERE m.id = material_id AND public.is_teacher_of_class(m.class_id)
    ) AND uploaded_by = auth.uid()
  );

CREATE POLICY "material_completions_select"
  ON public.material_completions FOR SELECT
  TO authenticated
  USING (
    student_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.materials m
      WHERE m.id = material_id AND public.is_teacher_of_class(m.class_id)
    )
  );

-- ============================================================================
-- POLICIES: VIDEOS, PROGRESS, NOTES, COMMENTS
-- ============================================================================
CREATE POLICY "videos_select_access"
  ON public.videos FOR SELECT
  TO authenticated
  USING (public.has_class_access(class_id));

CREATE POLICY "videos_manage_teacher"
  ON public.videos FOR ALL
  TO authenticated
  USING (public.is_teacher_of_class(class_id))
  WITH CHECK (public.is_teacher_of_class(class_id) AND created_by = auth.uid());

CREATE POLICY "video_progress_select"
  ON public.video_progress FOR SELECT
  TO authenticated
  USING (
    student_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.videos v
      WHERE v.id = video_id AND public.is_teacher_of_class(v.class_id)
    )
  );

CREATE POLICY "video_notes_own"
  ON public.video_notes FOR ALL
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "video_comments_select"
  ON public.video_comments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.videos v
      WHERE v.id = video_id AND public.has_class_access(v.class_id)
    )
  );

CREATE POLICY "video_comments_insert"
  ON public.video_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.videos v
      WHERE v.id = video_id AND public.has_class_access(v.class_id)
    )
  );

CREATE POLICY "video_comments_delete"
  ON public.video_comments FOR DELETE
  TO authenticated
  USING (
    author_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.videos v
      WHERE v.id = video_id AND public.is_teacher_of_class(v.class_id)
    )
  );

-- ============================================================================
-- POLICIES: ASSIGNMENTS, QUESTIONS, SUBMISSIONS, ANSWERS
-- ============================================================================
CREATE POLICY "assignments_select_access"
  ON public.assignments FOR SELECT
  TO authenticated
  USING (public.has_class_access(class_id));

CREATE POLICY "assignments_manage_teacher"
  ON public.assignments FOR ALL
  TO authenticated
  USING (public.is_teacher_of_class(class_id))
  WITH CHECK (public.is_teacher_of_class(class_id) AND created_by = auth.uid());

CREATE POLICY "assignment_questions_select_access"
  ON public.assignment_questions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_id AND public.has_class_access(a.class_id)
    )
  );

CREATE POLICY "assignment_questions_manage_teacher"
  ON public.assignment_questions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_id AND public.is_teacher_of_class(a.class_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_id AND public.is_teacher_of_class(a.class_id)
    )
  );

-- Lindungi kunci jawaban tugas agar tidak pernah terekspos ke client PostgREST siswa!
REVOKE SELECT (correct_answer, grading_keywords) ON public.assignment_questions FROM anon, authenticated;

CREATE POLICY "assignment_submissions_select"
  ON public.assignment_submissions FOR SELECT
  TO authenticated
  USING (
    student_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_id AND public.is_teacher_of_class(a.class_id)
    )
  );

CREATE POLICY "assignment_answers_select"
  ON public.assignment_answers FOR SELECT
  TO authenticated
  USING (
    student_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.assignments a
      JOIN public.assignment_submissions s ON s.assignment_id = a.id
      WHERE s.id = submission_id AND public.is_teacher_of_class(a.class_id)
    )
  );

-- ============================================================================
-- POLICIES: QUIZ GAMES, QUESTIONS, ATTEMPTS
-- ============================================================================
CREATE POLICY "quiz_games_select_access"
  ON public.quiz_games FOR SELECT
  TO authenticated
  USING (public.has_class_access(class_id));

CREATE POLICY "quiz_games_manage_teacher"
  ON public.quiz_games FOR ALL
  TO authenticated
  USING (public.is_teacher_of_class(class_id))
  WITH CHECK (public.is_teacher_of_class(class_id) AND created_by = auth.uid());

CREATE POLICY "quiz_questions_select_access"
  ON public.quiz_questions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quiz_games g
      WHERE g.id = game_id AND public.has_class_access(g.class_id)
    )
  );

CREATE POLICY "quiz_questions_manage_teacher"
  ON public.quiz_questions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quiz_games g
      WHERE g.id = game_id AND public.is_teacher_of_class(g.class_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.quiz_games g
      WHERE g.id = game_id AND public.is_teacher_of_class(g.class_id)
    )
  );

-- Lindungi kunci jawaban quiz agar tidak pernah terekspos ke client PostgREST siswa!
REVOKE SELECT (correct_option_index) ON public.quiz_questions FROM anon, authenticated;

CREATE POLICY "quiz_attempts_select"
  ON public.quiz_attempts FOR SELECT
  TO authenticated
  USING (
    student_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.quiz_games g
      WHERE g.id = game_id AND public.has_class_access(g.class_id)
    )
  );

CREATE POLICY "quiz_attempt_answers_select"
  ON public.quiz_attempt_answers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quiz_attempts qa
      WHERE qa.id = attempt_id AND qa.student_id = auth.uid()
    )
  );

-- ============================================================================
-- POLICIES: FORUM DISKUSI
-- ============================================================================
CREATE POLICY "forum_posts_select"
  ON public.forum_posts FOR SELECT
  TO authenticated
  USING (public.has_class_access(class_id));

CREATE POLICY "forum_posts_insert"
  ON public.forum_posts FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.has_class_access(class_id)
    AND (
      (is_pinned = false AND is_announcement = false)
      OR public.is_teacher_of_class(class_id)
    )
  );

CREATE POLICY "forum_posts_update_teacher_or_author"
  ON public.forum_posts FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid() OR public.is_teacher_of_class(class_id))
  WITH CHECK (
    public.is_teacher_of_class(class_id)
    OR (author_id = auth.uid() AND is_pinned = false AND is_announcement = false)
  );

CREATE POLICY "forum_posts_delete"
  ON public.forum_posts FOR DELETE
  TO authenticated
  USING (author_id = auth.uid() OR public.is_teacher_of_class(class_id));

CREATE POLICY "forum_replies_select"
  ON public.forum_replies FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.forum_posts fp
      WHERE fp.id = post_id AND public.has_class_access(fp.class_id)
    )
  );

CREATE POLICY "forum_replies_insert"
  ON public.forum_replies FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.forum_posts fp
      WHERE fp.id = post_id AND public.has_class_access(fp.class_id)
    )
  );

CREATE POLICY "forum_replies_delete"
  ON public.forum_replies FOR DELETE
  TO authenticated
  USING (
    author_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.forum_posts fp
      WHERE fp.id = post_id AND public.is_teacher_of_class(fp.class_id)
    )
  );

-- ============================================================================
-- POLICIES: GAMIFIKASI & NOTIFIKASI
-- ============================================================================
CREATE POLICY "exp_transactions_select_own"
  ON public.exp_transactions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "badges_select_all"
  ON public.badges FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "user_badges_select_peers"
  ON public.user_badges FOR SELECT
  TO authenticated
  USING (public.shares_class_with_user(user_id));

CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
