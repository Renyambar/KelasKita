'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { MAX_AVATAR_SIZE_BYTES } from '@/lib/constants/gamification';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/lib/validations/schemas';

export interface ActionResult {
  success: boolean;
  message: string;
}

export async function loginAction(formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data login tidak valid.',
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error) {
    return {
      success: false,
      message:
        error.message === 'Invalid login credentials'
          ? 'Email atau kata sandi salah.'
          : error.message,
    };
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export async function registerAction(formData: FormData): Promise<ActionResult> {
  const rawRole = formData.get('role');
  const parsed = registerSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    role: rawRole === 'guru' ? 'guru' : 'siswa',
    teacherCode: formData.get('teacherCode') || '',
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data pendaftaran tidak valid.',
    };
  }

  const email = parsed.data.email.toLowerCase();
  const supabase = await createClient();

  if (parsed.data.role === 'guru') {
    const requiredTeacherCode = process.env.TEACHER_REGISTRATION_CODE?.trim();
    if (requiredTeacherCode && parsed.data.teacherCode !== requiredTeacherCode) {
      return {
        success: false,
        message: 'Kode akses registrasi guru tidak valid.',
      };
    }

    const admin = createAdminClient();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.fullName },
      app_metadata: { provisioned_role: 'guru' },
    });

    if (createError) {
      const msg = createError.message.toLowerCase();
      if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
        return {
          success: false,
          message: 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa Password.',
        };
      }
      return {
        success: false,
        message: createError.message,
      };
    }

    if (created.user) {
      // Pastikan role pada profil diset 'guru' dan tanpa bonus EXP siswa
      await admin
        .from('profiles')
        .update({ role: 'guru', full_name: parsed.data.fullName, total_exp: 0 })
        .eq('id', created.user.id);
      await admin
        .from('exp_transactions')
        .delete()
        .eq('idempotency_key', `orientation:${created.user.id}`);
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });

    if (signInError) {
      return {
        success: true,
        message: 'Akun Guru berhasil dibuat! Silakan masuk dengan email dan kata sandi Anda.',
      };
    }

    revalidatePath('/', 'layout');
    redirect('/dashboard');
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const { data, error } = await supabase.auth.signUp({
    email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${appUrl}/api/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes('already registered')) {
      return {
        success: false,
        message: 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa Password.',
      };
    }
    return {
      success: false,
      message: error.message,
    };
  }

  // Supabase mengembalikan user dengan identities kosong jika email duplikat saat email confirmation aktif
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return {
      success: false,
      message: 'Email sudah terdaftar. Silakan masuk menggunakan akun tersebut.',
    };
  }

  if (data.session) {
    revalidatePath('/', 'layout');
    redirect('/dashboard');
  }

  return {
    success: true,
    message: 'Pendaftaran berhasil! Silakan periksa email Anda untuk konfirmasi sebelum masuk.',
  };
}

export async function registerStudentAction(formData: FormData): Promise<ActionResult> {
  formData.set('role', 'siswa');
  return registerAction(formData);
}

export async function forgotPasswordAction(formData: FormData): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Email tidak valid.',
    };
  }

  const supabase = await createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email.toLowerCase(),
    {
      redirectTo: `${appUrl}/api/auth/callback?next=/reset-password`,
    }
  );

  if (error) {
    return { success: false, message: error.message };
  }

  return {
    success: true,
    message:
      'Tautan reset kata sandi telah dikirim jika email tersebut terdaftar di sistem.',
  };
}

export async function resetPasswordAction(formData: FormData): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Kata sandi baru tidak valid.',
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/', 'layout');
  return {
    success: true,
    message: 'Kata sandi berhasil diperbarui! Anda akan diarahkan ke dashboard.',
  };
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}

export async function updateProfileAction(formData: FormData): Promise<ActionResult> {
  const parsed = profileUpdateSchema.safeParse({
    fullName: formData.get('fullName'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Nama tidak valid.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: 'Sesi tidak ditemukan.' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({ full_name: parsed.data.fullName })
    .eq('id', user.id);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/', 'layout');
  revalidatePath('/profile');
  revalidatePath('/dashboard');
  return { success: true, message: 'Profil berhasil diperbarui.' };
}

const ALLOWED_AVATAR_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

function extractAvatarStoragePath(avatarUrl: string | null | undefined, userId: string): string | null {
  if (!avatarUrl) return null;
  const marker = '/object/public/avatars/';
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = avatarUrl.slice(idx + marker.length).split('?')[0];
  const decoded = decodeURIComponent(rawPath);
  return decoded.startsWith(`${userId}/`) ? decoded : null;
}

export async function uploadAvatarAction(
  formData: FormData
): Promise<ActionResult & { avatarUrl?: string }> {
  const file = formData.get('avatar');
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, message: 'Pilih file foto terlebih dahulu.' };
  }

  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    return { success: false, message: 'Ukuran foto profil maksimal 2 MB.' };
  }

  const mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
    return {
      success: false,
      message: 'Format foto tidak didukung. Gunakan PNG, JPG, atau WEBP.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: 'Sesi tidak ditemukan. Silakan masuk ulang.' };
  }

  const { data: currentProfile } = await supabase
    .from('profiles')
    .select('avatar_url')
    .eq('id', user.id)
    .single();

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${user.id}/${Date.now()}_${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from('avatars')
    .upload(storagePath, buffer, {
      contentType: mime || 'image/png',
      upsert: false,
    });

  if (uploadErr) {
    return { success: false, message: `Gagal mengunggah foto: ${uploadErr.message}` };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('avatars').getPublicUrl(storagePath);

  const { error: updateErr } = await supabase
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', user.id);

  if (updateErr) {
    return { success: false, message: updateErr.message };
  }

  const oldPath = extractAvatarStoragePath(currentProfile?.avatar_url, user.id);
  if (oldPath) {
    const admin = createAdminClient();
    await admin.storage.from('avatars').remove([oldPath]);
  }

  revalidatePath('/', 'layout');
  revalidatePath('/profile');
  revalidatePath('/dashboard');
  return {
    success: true,
    message: 'Foto profil berhasil diperbarui!',
    avatarUrl: publicUrl,
  };
}

export async function deleteAvatarAction(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: 'Sesi tidak ditemukan.' };
  }

  const { data: currentProfile } = await supabase
    .from('profiles')
    .select('avatar_url')
    .eq('id', user.id)
    .single();

  if (!currentProfile?.avatar_url) {
    return { success: false, message: 'Belum ada foto profil untuk dihapus.' };
  }

  const { error: updateErr } = await supabase
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', user.id);

  if (updateErr) {
    return { success: false, message: updateErr.message };
  }

  const oldPath = extractAvatarStoragePath(currentProfile.avatar_url, user.id);
  if (oldPath) {
    const admin = createAdminClient();
    await admin.storage.from('avatars').remove([oldPath]);
  }

  revalidatePath('/', 'layout');
  revalidatePath('/profile');
  revalidatePath('/dashboard');
  return { success: true, message: 'Foto profil berhasil dihapus.' };
}

export async function changePasswordAction(formData: FormData): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get('currentPassword'),
    newPassword: formData.get('newPassword'),
    confirmNewPassword: formData.get('confirmNewPassword'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data kata sandi tidak valid.',
    };
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return {
      success: false,
      message: 'Kata sandi baru harus berbeda dari kata sandi saat ini.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { success: false, message: 'Sesi tidak ditemukan. Silakan masuk ulang.' };
  }

  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyErr) {
    return { success: false, message: 'Kata sandi saat ini salah.' };
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updateErr) {
    return { success: false, message: updateErr.message };
  }

  revalidatePath('/profile');
  return { success: true, message: 'Kata sandi berhasil diubah!' };
}
