'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { MAX_VIDEO_SIZE_BYTES } from '@/lib/constants/gamification';
import { parseYouTubeId } from '@/lib/utils';
import { createAdminClient } from '@/lib/supabase/admin';
import { videoSchema } from '@/lib/validations/schemas';
import { requireAuthenticatedProfile } from './auth-helper';
import { awardExpIdempotent, syncStudentBadges } from './gamification.service';
import { notifyClassMembers } from './notification.service';

export async function createVideoAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat menambahkan video.' };
  }

  let chapters: unknown[] = [];
  const rawChapters = String(formData.get('chaptersRaw') || '').trim();
  if (rawChapters) {
    chapters = rawChapters
      .split('\n')
      .map((line) => {
        const [timePart, labelPart] = line.split('|').map((s) => s.trim());
        if (!labelPart) return null;
        const parts = (timePart || '0:0').split(':').map(Number);
        const timeSec =
          parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0] || 0;
        return {
          timeSec: Number.isNaN(timeSec) ? 0 : Math.max(0, timeSec),
          label: labelPart,
          slideTitle: labelPart,
          slidePoints: [],
          subtitle: '',
        };
      })
      .filter(Boolean);
  }

  let sourceType = String(formData.get('sourceType') || 'youtube') as
    | 'youtube'
    | 'video'
    | 'interactive';
  let sourceUrl = String(formData.get('sourceUrl') || '').trim();
  const classId = String(formData.get('classId') || '');

  const parsed = videoSchema.safeParse({
    classId,
    title: formData.get('title'),
    category: formData.get('category') || 'Video',
    description: formData.get('description') || '',
    sourceType,
    sourceUrl,
    durationSeconds: formData.get('durationSeconds') || 60,
    expReward: formData.get('expReward') || 25,
    chapters,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data video tidak valid.',
    };
  }

  const { data: cls } = await supabase
    .from('classes')
    .select('id, name')
    .eq('id', parsed.data.classId)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Kelas tidak ditemukan.' };
  }

  const uploadedVideoPath = String(formData.get('uploadedVideoPath') || '').trim();
  const uploadedVideo = formData.get('videoFile');

  if (sourceType === 'video' && uploadedVideoPath) {
    if (
      !uploadedVideoPath.startsWith(`${parsed.data.classId}/`) ||
      uploadedVideoPath.includes('..')
    ) {
      return { success: false, message: 'Path file video tidak valid.' };
    }
    sourceUrl = `storage://${uploadedVideoPath}`;
  } else if (
    sourceType === 'video' &&
    uploadedVideo instanceof File &&
    uploadedVideo.size > 0
  ) {
    if (uploadedVideo.size > MAX_VIDEO_SIZE_BYTES) {
      return { success: false, message: 'Ukuran file video maksimal 100 MB.' };
    }
    const safeName = uploadedVideo.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${parsed.data.classId}/${Date.now()}_${safeName}`;
    const buffer = Buffer.from(await uploadedVideo.arrayBuffer());
    const { error: uploadErr } = await supabase.storage
      .from('video-files')
      .upload(storagePath, buffer, {
        contentType: uploadedVideo.type || 'video/mp4',
      });

    if (uploadErr) {
      return { success: false, message: `Gagal mengunggah video: ${uploadErr.message}` };
    }
    sourceUrl = `storage://${storagePath}`;
  } else if (sourceType === 'youtube') {
    if (!sourceUrl) {
      return { success: false, message: 'Masukkan link YouTube atau URL video.' };
    }
    if (!parseYouTubeId(sourceUrl)) {
      sourceType = 'video';
    }
  }

  const { error } = await supabase.from('videos').insert({
    class_id: parsed.data.classId,
    title: parsed.data.title,
    category: parsed.data.category,
    description: parsed.data.description,
    source_type: sourceType,
    source_url: sourceUrl,
    duration_seconds: parsed.data.durationSeconds,
    exp_reward: parsed.data.expReward,
    gradient: 'from-indigo-600 via-blue-600 to-cyan-600',
    chapters:
      parsed.data.chapters.length > 0
        ? parsed.data.chapters
        : [{ timeSec: 0, label: 'Mulai Video', slideTitle: parsed.data.title }],
    created_by: profile.id,
  });

  if (error) {
    if (uploadedVideoPath) {
      await supabase.storage.from('video-files').remove([uploadedVideoPath]);
    }
    return { success: false, message: error.message };
  }

  await notifyClassMembers({
    classId: parsed.data.classId,
    excludeUserId: profile.id,
    type: 'video',
    title: `Video Baru di ${cls.name}`,
    message: `${parsed.data.title} (+${parsed.data.expReward} EXP)`,
    linkUrl: '/videos',
  });

  revalidatePath('/videos');
  revalidatePath('/dashboard');
  return { success: true, message: 'Video pembelajaran berhasil dipublikasikan!' };
}

export async function deleteVideoAction(videoId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const { data: existing } = await supabase
    .from('videos')
    .select('source_url')
    .eq('id', videoId)
    .eq('created_by', profile.id)
    .single();

  const { error } = await supabase
    .from('videos')
    .delete()
    .eq('id', videoId)
    .eq('created_by', profile.id);

  if (error) {
    return { success: false, message: error.message };
  }

  if (existing?.source_url?.startsWith('storage://')) {
    const filePath = existing.source_url.replace('storage://', '');
    await supabase.storage.from('video-files').remove([filePath]);
  }

  revalidatePath('/videos');
  return { success: true, message: 'Video berhasil dihapus.' };
}

export async function updateVideoProgressAction(
  videoId: string,
  watchedSeconds: number
) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'siswa') {
    return { success: false, progressPercent: 0 };
  }

  const { data: video } = await supabase
    .from('videos')
    .select('id, duration_seconds')
    .eq('id', videoId)
    .single();

  if (!video) {
    return { success: false, progressPercent: 0 };
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('video_progress')
    .select('watched_seconds, progress_percent, is_completed')
    .eq('video_id', videoId)
    .eq('student_id', profile.id)
    .maybeSingle();

  const duration = Math.max(15, video.duration_seconds || 60);
  const clampedWatched = Math.max(
    existing?.watched_seconds || 0,
    Math.min(duration, Math.floor(watchedSeconds))
  );
  const computedPercent = Math.min(
    100,
    Math.max(existing?.progress_percent || 0, Math.round((clampedWatched / duration) * 100))
  );

  await admin.from('video_progress').upsert(
    {
      video_id: videoId,
      student_id: profile.id,
      watched_seconds: clampedWatched,
      progress_percent: computedPercent,
      last_watched_at: new Date().toISOString(),
    },
    { onConflict: 'video_id,student_id' }
  );

  return { success: true, progressPercent: computedPercent };
}

export async function claimVideoExpAction(videoId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'siswa') {
    return { success: false, message: 'Hanya siswa yang dapat mengklaim EXP video.' };
  }

  const { data: video } = await supabase
    .from('videos')
    .select('id, title, exp_reward, duration_seconds')
    .eq('id', videoId)
    .single();

  if (!video) {
    return { success: false, message: 'Video tidak ditemukan.' };
  }

  const admin = createAdminClient();
  const { data: prog } = await admin
    .from('video_progress')
    .select('*')
    .eq('video_id', videoId)
    .eq('student_id', profile.id)
    .maybeSingle();

  // Validasi server: progres tontonan minimal 80% sebelum EXP dapat diklaim
  if (!prog || prog.progress_percent < 80) {
    return {
      success: false,
      message: `Tonton video minimal 80% terlebih dahulu (progres saat ini: ${prog?.progress_percent || 0}%).`,
    };
  }

  if (prog.exp_claimed) {
    return { success: false, message: 'EXP video ini sudah pernah diklaim.' };
  }

  await admin
    .from('video_progress')
    .update({
      progress_percent: 100,
      is_completed: true,
      exp_claimed: true,
      completed_at: new Date().toISOString(),
    })
    .eq('id', prog.id);

  const expResult = await awardExpIdempotent({
    userId: profile.id,
    amount: video.exp_reward,
    reason: `Menyelesaikan Video: ${video.title}`,
    sourceType: 'video',
    sourceId: video.id,
    idempotencyKey: `video:${profile.id}:${video.id}`,
  });

  await syncStudentBadges(profile.id);
  revalidatePath(`/videos/${videoId}`);
  revalidatePath('/videos');
  revalidatePath('/dashboard');
  revalidatePath('/profile');

  return {
    success: true,
    message: expResult.awarded
      ? `Video selesai! +${video.exp_reward} EXP diperoleh.`
      : 'Video ditandai selesai.',
  };
}

export async function addVideoNoteAction(
  videoId: string,
  timestampSeconds: number,
  noteText: string
) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  const parsed = z.string().trim().min(1).max(1000).safeParse(noteText);
  if (!parsed.success) {
    return { success: false, message: 'Catatan tidak boleh kosong.' };
  }

  const { error } = await supabase.from('video_notes').insert({
    video_id: videoId,
    student_id: profile.id,
    timestamp_seconds: Math.max(0, Math.floor(timestampSeconds)),
    note_text: parsed.data,
  });

  if (error) return { success: false, message: error.message };
  revalidatePath(`/videos/${videoId}`);
  return { success: true, message: 'Catatan pribadi tersimpan!' };
}

export async function deleteVideoNoteAction(videoId: string, noteId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  const { error } = await supabase
    .from('video_notes')
    .delete()
    .eq('id', noteId)
    .eq('student_id', profile.id);

  if (error) return { success: false, message: error.message };
  revalidatePath(`/videos/${videoId}`);
  return { success: true, message: 'Catatan dihapus.' };
}

export async function addVideoCommentAction(videoId: string, content: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  const parsed = z.string().trim().min(1).max(1500).safeParse(content);
  if (!parsed.success) {
    return { success: false, message: 'Komentar tidak boleh kosong.' };
  }

  const { error } = await supabase.from('video_comments').insert({
    video_id: videoId,
    author_id: profile.id,
    content: parsed.data,
  });

  if (error) return { success: false, message: error.message };
  revalidatePath(`/videos/${videoId}`);
  return { success: true, message: 'Komentar terkirim!' };
}
