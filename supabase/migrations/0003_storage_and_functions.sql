-- ============================================================================
-- KelasKita LMS — Migration 0003: Auth Trigger, Storage Buckets & Server Functions
-- ============================================================================

-- 1. Trigger otomatis membuat profil saat user baru mendaftar via Supabase Auth.
-- PENTING: Role publik SELALU dipaksa 'siswa'. Role 'guru' hanya bisa diberikan oleh service_role / admin.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_role text;
BEGIN
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
  -- Hanya izinkan role 'guru' jika metadata dibuat via admin/seed terpercaya dengan flag provisioned_teacher=true
  IF (NEW.raw_app_meta_data->>'provisioned_role') = 'guru' THEN
    v_role := 'guru';
  ELSE
    v_role := 'siswa';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role, total_exp, current_level)
  VALUES (
    NEW.id,
    lower(NEW.email),
    v_full_name,
    v_role,
    CASE WHEN v_role = 'siswa' THEN 20 ELSE 0 END,
    1
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_role = 'siswa' THEN
    INSERT INTO public.exp_transactions (user_id, amount, reason, source_type, source_id, idempotency_key)
    VALUES (
      NEW.id,
      20,
      'Bonus Bergabung di KelasKita',
      'orientation',
      NEW.id::text,
      'orientation:' || NEW.id::text
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 2. Fungsi hitung level dari total EXP (sinkron dengan konstanta aplikasi)
CREATE OR REPLACE FUNCTION public.compute_level_from_exp(p_exp integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_exp >= 550 THEN 5
    WHEN p_exp >= 350 THEN 4
    WHEN p_exp >= 200 THEN 3
    WHEN p_exp >= 100 THEN 2
    ELSE 1
  END;
$$;

-- 3. Fungsi RPC aman untuk siswa bergabung kelas dengan kode kelas
CREATE OR REPLACE FUNCTION public.join_class_by_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_role text;
  v_class record;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_user_id;
  IF v_role <> 'siswa' THEN
    RAISE EXCEPTION 'Hanya akun siswa yang dapat bergabung dengan kode kelas.';
  END IF;

  SELECT id, name, code INTO v_class
  FROM public.classes
  WHERE upper(code) = upper(trim(p_code))
  LIMIT 1;

  IF v_class.id IS NULL THEN
    RAISE EXCEPTION 'Kode kelas tidak ditemukan.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.class_members
    WHERE class_id = v_class.id AND student_id = v_user_id
  ) THEN
    RETURN jsonb_build_object('status', 'already_member', 'class_id', v_class.id, 'class_name', v_class.name);
  END IF;

  INSERT INTO public.class_members (class_id, student_id)
  VALUES (v_class.id, v_user_id);

  RETURN jsonb_build_object('status', 'joined', 'class_id', v_class.id, 'class_name', v_class.name);
END;
$$;

REVOKE ALL ON FUNCTION public.join_class_by_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_class_by_code(text) TO authenticated;

-- 4. Fungsi server-only pemberian EXP idempoten + update level atomik
CREATE OR REPLACE FUNCTION public.award_exp_idempotent(
  p_user_id uuid,
  p_amount integer,
  p_reason text,
  p_source_type text,
  p_source_id text,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_old_level integer;
  v_new_exp integer;
  v_new_level integer;
  v_inserted_id uuid;
BEGIN
  IF p_amount <= 0 THEN
    RETURN jsonb_build_object('awarded', false, 'reason', 'invalid_amount');
  END IF;

  SELECT role, current_level INTO v_role, v_old_level
  FROM public.profiles
  WHERE id = p_user_id;

  IF v_role IS NULL OR v_role <> 'siswa' THEN
    RETURN jsonb_build_object('awarded', false, 'reason', 'not_student');
  END IF;

  INSERT INTO public.exp_transactions (user_id, amount, reason, source_type, source_id, idempotency_key)
  VALUES (p_user_id, p_amount, p_reason, p_source_type, p_source_id, p_idempotency_key)
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING id INTO v_inserted_id;

  IF v_inserted_id IS NULL THEN
    RETURN jsonb_build_object('awarded', false, 'reason', 'duplicate');
  END IF;

  UPDATE public.profiles
  SET total_exp = total_exp + p_amount,
      current_level = public.compute_level_from_exp(total_exp + p_amount)
  WHERE id = p_user_id
  RETURNING total_exp, current_level INTO v_new_exp, v_new_level;

  IF v_new_level > v_old_level THEN
    INSERT INTO public.notifications (user_id, type, title, message, link_url)
    VALUES (
      p_user_id,
      'gamification',
      'Selamat! Naik ke Level ' || v_new_level,
      'Total EXP kamu kini ' || v_new_exp || ' EXP. Terus pertahankan semangat belajarmu!',
      '/profile'
    );
  END IF;

  RETURN jsonb_build_object(
    'awarded', true,
    'amount', p_amount,
    'total_exp', v_new_exp,
    'old_level', v_old_level,
    'new_level', v_new_level,
    'leveled_up', v_new_level > v_old_level
  );
END;
$$;

REVOKE ALL ON FUNCTION public.award_exp_idempotent(uuid, integer, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.award_exp_idempotent(uuid, integer, text, text, text, text) TO service_role;

-- 5. Storage Buckets & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('material-attachments', 'material-attachments', false, 10485760, ARRAY['application/pdf', 'text/plain', 'image/png', 'image/jpeg', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  ('video-files', 'video-files', false, 104857600, ARRAY['video/mp4', 'video/webm', 'video/ogg']),
  ('avatars', 'avatars', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies (path diawali class_id/ atau user_id/)
CREATE POLICY "storage_avatars_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'avatars');

CREATE POLICY "storage_avatars_owner_write"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "storage_avatars_owner_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "storage_avatars_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "storage_materials_class_read"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('material-attachments', 'video-files')
    AND public.has_class_access(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "storage_materials_teacher_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('material-attachments', 'video-files')
    AND public.is_teacher_of_class(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "storage_materials_teacher_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('material-attachments', 'video-files')
    AND public.is_teacher_of_class(((storage.foldername(name))[1])::uuid)
  );
