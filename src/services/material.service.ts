'use server';

import { revalidatePath } from 'next/cache';
import { MAX_ATTACHMENT_SIZE_BYTES } from '@/lib/constants/gamification';
import { createAdminClient } from '@/lib/supabase/admin';
import { materialSchema } from '@/lib/validations/schemas';
import { requireAuthenticatedProfile } from './auth-helper';
import { awardExpIdempotent, syncStudentBadges } from './gamification.service';
import { notifyClassMembers } from './notification.service';

const ALLOWED_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export async function createMaterialAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat membuat materi.' };
  }

  const parsed = materialSchema.safeParse({
    classId: formData.get('classId'),
    title: formData.get('title'),
    category: formData.get('category') || 'Materi',
    content: formData.get('content'),
    expReward: formData.get('expReward') || 20,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data materi tidak valid.',
    };
  }

  // Verifikasi guru adalah pemilik kelas
  const { data: cls } = await supabase
    .from('classes')
    .select('id, name')
    .eq('id', parsed.data.classId)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Kelas tidak ditemukan atau bukan tanggung jawab Anda.' };
  }

  // Cek lampiran yang sudah diunggah langsung dari browser ke Supabase Storage (menghindari batas 4.5 MB Vercel)
  const attachmentPath = String(formData.get('attachmentPath') || '').trim();
  const attachmentName = String(formData.get('attachmentName') || '').trim();
  const attachmentSize = Number(formData.get('attachmentSize') || 0);
  const attachmentMimeType = String(
    formData.get('attachmentMimeType') || 'application/octet-stream'
  ).trim();

  if (attachmentPath) {
    if (
      !attachmentPath.startsWith(`${parsed.data.classId}/`) ||
      attachmentPath.includes('..')
    ) {
      return { success: false, message: 'Path lampiran tidak valid.' };
    }
    if (attachmentSize > MAX_ATTACHMENT_SIZE_BYTES) {
      return { success: false, message: 'Ukuran lampiran maksimal 10 MB.' };
    }
  }

  // Fallback jika file dikirim langsung via FormData (< 4.5 MB)
  const attachment = formData.get('attachment');
  let validFile: File | null = null;
  if (!attachmentPath && attachment instanceof File && attachment.size > 0) {
    if (attachment.size > MAX_ATTACHMENT_SIZE_BYTES) {
      return { success: false, message: 'Ukuran lampiran maksimal 10 MB.' };
    }
    if (!ALLOWED_ATTACHMENT_TYPES.has(attachment.type)) {
      return {
        success: false,
        message: 'Format file tidak didukung. Gunakan PDF, TXT, DOCX, PPTX, PNG, atau JPG.',
      };
    }
    validFile = attachment;
  }

  const { data: material, error: matError } = await supabase
    .from('materials')
    .insert({
      class_id: parsed.data.classId,
      title: parsed.data.title,
      category: parsed.data.category,
      content: parsed.data.content,
      exp_reward: parsed.data.expReward,
      created_by: profile.id,
    })
    .select()
    .single();

  if (matError || !material) {
    if (attachmentPath) {
      await supabase.storage.from('material-attachments').remove([attachmentPath]);
    }
    return { success: false, message: matError?.message || 'Gagal menyimpan materi.' };
  }

  if (attachmentPath) {
    const { error: attErr } = await supabase.from('material_attachments').insert({
      material_id: material.id,
      file_name: attachmentName || attachmentPath.split('/').pop() || 'lampiran',
      file_path: attachmentPath,
      file_size: Math.max(0, Math.floor(attachmentSize)),
      mime_type: attachmentMimeType,
      uploaded_by: profile.id,
    });

    if (attErr) {
      return {
        success: false,
        message: `Materi tersimpan, namun metadata lampiran gagal disimpan: ${attErr.message}`,
      };
    }
  } else if (validFile) {
    const safeName = validFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${parsed.data.classId}/${material.id}/${Date.now()}_${safeName}`;
    const buffer = Buffer.from(await validFile.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from('material-attachments')
      .upload(storagePath, buffer, {
        contentType: validFile.type || 'application/octet-stream',
        upsert: false,
      });

    if (uploadError) {
      return {
        success: false,
        message: `Materi tersimpan, namun lampiran gagal diunggah: ${uploadError.message}`,
      };
    }

    await supabase.from('material_attachments').insert({
      material_id: material.id,
      file_name: validFile.name,
      file_path: storagePath,
      file_size: validFile.size,
      mime_type: validFile.type || 'application/octet-stream',
      uploaded_by: profile.id,
    });
  }

  await notifyClassMembers({
    classId: parsed.data.classId,
    excludeUserId: profile.id,
    type: 'material',
    title: `Materi Baru di ${cls.name}`,
    message: `${parsed.data.title} (+${parsed.data.expReward} EXP)`,
    linkUrl: '/materials',
  });

  revalidatePath('/materials');
  revalidatePath('/dashboard');
  return { success: true, message: 'Materi berhasil dipublikasikan!' };
}

export async function deleteMaterialAction(materialId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const { data: attachments } = await supabase
    .from('material_attachments')
    .select('file_path')
    .eq('material_id', materialId);

  const { error } = await supabase
    .from('materials')
    .delete()
    .eq('id', materialId)
    .eq('created_by', profile.id);

  if (error) {
    return { success: false, message: error.message };
  }

  if (attachments && attachments.length > 0) {
    await supabase.storage
      .from('material-attachments')
      .remove(attachments.map((a) => a.file_path));
  }

  revalidatePath('/materials');
  revalidatePath('/dashboard');
  return { success: true, message: 'Materi berhasil dihapus.' };
}

export async function completeMaterialAction(materialId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'siswa') {
    return { success: false, message: 'Hanya siswa yang dapat menandai materi selesai.' };
  }

  const { data: material } = await supabase
    .from('materials')
    .select('id, title, exp_reward, class_id')
    .eq('id', materialId)
    .single();

  if (!material) {
    return { success: false, message: 'Materi tidak ditemukan atau tidak dapat diakses.' };
  }

  const admin = createAdminClient();
  const { error: compErr } = await admin.from('material_completions').upsert(
    {
      material_id: material.id,
      student_id: profile.id,
    },
    { onConflict: 'material_id,student_id' }
  );

  if (compErr) {
    return { success: false, message: compErr.message };
  }

  const expResult = await awardExpIdempotent({
    userId: profile.id,
    amount: material.exp_reward,
    reason: `Menyelesaikan Materi: ${material.title}`,
    sourceType: 'material',
    sourceId: material.id,
    idempotencyKey: `material:${profile.id}:${material.id}`,
  });

  await syncStudentBadges(profile.id);
  revalidatePath('/materials');
  revalidatePath('/dashboard');
  revalidatePath('/profile');

  return {
    success: true,
    message: expResult.awarded
      ? `Materi selesai! +${material.exp_reward} EXP diperoleh.`
      : 'Materi ditandai selesai.',
  };
}

export async function getAttachmentSignedUrlAction(attachmentId: string) {
  const { supabase } = await requireAuthenticatedProfile();

  const { data: att, error } = await supabase
    .from('material_attachments')
    .select('id, file_name, file_path')
    .eq('id', attachmentId)
    .single();

  if (error || !att) {
    return { success: false, message: 'Lampiran tidak ditemukan atau akses ditolak.' };
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from('material-attachments')
    .createSignedUrl(att.file_path, 120, { download: att.file_name });

  if (signErr || !signed) {
    return { success: false, message: signErr?.message || 'Gagal membuat tautan unduhan.' };
  }

  return { success: true, url: signed.signedUrl };
}
