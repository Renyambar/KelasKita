'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { CLASS_GRADIENTS } from '@/lib/constants/gamification';
import { generateClassCode } from '@/lib/utils';
import {
  classCreateSchema,
  classUpdateSchema,
  joinClassSchema,
} from '@/lib/validations/schemas';
import { requireAuthenticatedProfile } from './auth-helper';

export async function createClassAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat membuat kelas.' };
  }

  const parsed = classCreateSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') || '',
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data kelas tidak valid.',
    };
  }

  const { count } = await supabase
    .from('classes')
    .select('id', { count: 'exact', head: true })
    .eq('teacher_id', profile.id);

  const gradient = CLASS_GRADIENTS[(count || 0) % CLASS_GRADIENTS.length];
  const code = generateClassCode(parsed.data.name);

  const { error } = await supabase
    .from('classes')
    .insert({
      name: parsed.data.name,
      description: parsed.data.description || 'Kelas pembelajaran aktif.',
      code,
      color_gradient: gradient,
      teacher_id: profile.id,
    });

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/classes');
  revalidatePath('/dashboard');
  return {
    success: true,
    message: `Kelas "${parsed.data.name}" berhasil dibuat dengan kode ${code}!`,
  };
}

export async function updateClassAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const parsed = classUpdateSchema.safeParse({
    id: formData.get('id'),
    name: formData.get('name'),
    description: formData.get('description') || '',
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data kelas tidak valid.',
    };
  }

  const { error } = await supabase
    .from('classes')
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
    })
    .eq('id', parsed.data.id)
    .eq('teacher_id', profile.id);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/classes');
  revalidatePath(`/classes/${parsed.data.id}`);
  return { success: true, message: 'Informasi kelas berhasil diperbarui.' };
}

export async function regenerateClassCodeAction(classId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const { data: cls } = await supabase
    .from('classes')
    .select('id, name')
    .eq('id', classId)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Kelas tidak ditemukan.' };
  }

  const newCode = generateClassCode(cls.name);
  const { error } = await supabase
    .from('classes')
    .update({ code: newCode })
    .eq('id', classId)
    .eq('teacher_id', profile.id);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/classes');
  revalidatePath(`/classes/${classId}`);
  return { success: true, message: `Kode kelas diperbarui menjadi ${newCode}.` };
}

export async function deleteClassAction(classId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const { error } = await supabase
    .from('classes')
    .delete()
    .eq('id', classId)
    .eq('teacher_id', profile.id);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/classes');
  revalidatePath('/dashboard');
  return { success: true, message: 'Kelas berhasil dihapus.' };
}

export async function joinClassByCodeAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'siswa') {
    return {
      success: false,
      message: 'Hanya akun siswa yang dapat bergabung menggunakan kode kelas.',
    };
  }

  const parsed = joinClassSchema.safeParse({
    code: formData.get('code'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Kode kelas tidak valid.',
    };
  }

  const { data, error } = await supabase.rpc('join_class_by_code', {
    p_code: parsed.data.code,
  });

  if (error) {
    return { success: false, message: error.message };
  }

  const result = data as { status: string; class_name: string };
  revalidatePath('/classes');
  revalidatePath('/dashboard');

  if (result.status === 'already_member') {
    return {
      success: true,
      message: `Kamu sudah tergabung di kelas ${result.class_name}.`,
    };
  }

  return {
    success: true,
    message: `Berhasil bergabung ke kelas ${result.class_name}!`,
  };
}

export async function leaveClassAction(classId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'siswa') {
    return { success: false, message: 'Hanya siswa yang dapat keluar dari kelas.' };
  }

  const { error } = await supabase
    .from('class_members')
    .delete()
    .eq('class_id', classId)
    .eq('student_id', profile.id);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/classes');
  revalidatePath('/dashboard');
  return { success: true, message: 'Anda telah keluar dari kelas.' };
}

export async function removeStudentFromClassAction(
  classId: string,
  studentId: string
) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const { data: cls } = await supabase
    .from('classes')
    .select('id')
    .eq('id', classId)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Kelas tidak ditemukan.' };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('class_members')
    .delete()
    .eq('class_id', classId)
    .eq('student_id', studentId);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath(`/classes/${classId}`);
  return { success: true, message: 'Siswa berhasil dikeluarkan dari kelas.' };
}
