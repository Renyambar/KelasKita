'use server';

import { revalidatePath } from 'next/cache';
import { forumPostSchema, forumReplySchema } from '@/lib/validations/schemas';
import { requireAuthenticatedProfile } from './auth-helper';
import { awardExpIdempotent, syncStudentBadges } from './gamification.service';
import { createNotification, notifyClassMembers } from './notification.service';

export async function createForumPostAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const isAnnouncementRequested = formData.get('isAnnouncement') === 'true';
  const parsed = forumPostSchema.safeParse({
    classId: formData.get('classId'),
    title: formData.get('title'),
    content: formData.get('content'),
    isAnnouncement: profile.role === 'guru' ? isAnnouncementRequested : false,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data topik tidak valid.',
    };
  }

  const { data: post, error } = await supabase
    .from('forum_posts')
    .insert({
      class_id: parsed.data.classId,
      author_id: profile.id,
      title: parsed.data.title,
      content: parsed.data.content,
      is_pinned: parsed.data.isAnnouncement && profile.role === 'guru',
      is_announcement: parsed.data.isAnnouncement && profile.role === 'guru',
    })
    .select()
    .single();

  if (error || !post) {
    return { success: false, message: error?.message || 'Gagal menerbitkan topik.' };
  }

  if (profile.role === 'siswa') {
    await awardExpIdempotent({
      userId: profile.id,
      amount: 10,
      reason: 'Membuat Topik di Forum Diskusi',
      sourceType: 'forum',
      sourceId: post.id,
      idempotencyKey: `forum_post:${post.id}`,
    });
    await syncStudentBadges(profile.id);
  }

  if (post.is_announcement) {
    await notifyClassMembers({
      classId: parsed.data.classId,
      excludeUserId: profile.id,
      type: 'announcement',
      title: `Pengumuman: ${parsed.data.title}`,
      message: parsed.data.content.slice(0, 120),
      linkUrl: '/forum',
    });
  }

  revalidatePath('/forum');
  revalidatePath('/dashboard');
  return { success: true, message: 'Topik diskusi berhasil diterbitkan!' };
}

export async function addForumReplyAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const parsed = forumReplySchema.safeParse({
    postId: formData.get('postId'),
    content: formData.get('content'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Balasan tidak valid.',
    };
  }

  const { data: post } = await supabase
    .from('forum_posts')
    .select('id, title, author_id')
    .eq('id', parsed.data.postId)
    .single();

  if (!post) {
    return { success: false, message: 'Topik diskusi tidak ditemukan.' };
  }

  const { error } = await supabase.from('forum_replies').insert({
    post_id: parsed.data.postId,
    author_id: profile.id,
    content: parsed.data.content,
  });

  if (error) {
    return { success: false, message: error.message };
  }

  if (post.author_id !== profile.id) {
    await createNotification({
      userId: post.author_id,
      type: 'forum_reply',
      title: `Balasan Baru di "${post.title}"`,
      message: `${profile.full_name} membalas: ${parsed.data.content.slice(0, 100)}`,
      linkUrl: '/forum',
    });
  }

  if (profile.role === 'siswa') {
    await syncStudentBadges(profile.id);
  }

  revalidatePath('/forum');
  return { success: true, message: 'Balasan terkirim!' };
}

export async function togglePinPostAction(postId: string, nextPinned: boolean) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat menyematkan postingan.' };
  }

  const { error } = await supabase
    .from('forum_posts')
    .update({ is_pinned: nextPinned })
    .eq('id', postId);

  if (error) return { success: false, message: error.message };
  revalidatePath('/forum');
  return {
    success: true,
    message: nextPinned ? 'Postingan disematkan!' : 'Sematan dilepas.',
  };
}

export async function deleteForumPostAction(postId: string) {
  const { supabase } = await requireAuthenticatedProfile();
  const { error } = await supabase.from('forum_posts').delete().eq('id', postId);
  if (error) return { success: false, message: error.message };
  revalidatePath('/forum');
  return { success: true, message: 'Postingan berhasil dihapus.' };
}
