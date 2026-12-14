import { createAdminClient } from '@/lib/supabase/admin';

export type NotificationType =
  | 'assignment'
  | 'material'
  | 'video'
  | 'deadline'
  | 'grade'
  | 'feedback'
  | 'forum_reply'
  | 'gamification'
  | 'announcement';

export async function createNotification(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string;
}) {
  const admin = createAdminClient();
  const { error } = await admin.from('notifications').insert({
    user_id: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    link_url: params.linkUrl || '/dashboard',
  });

  if (error) {
    console.error('createNotification error:', error);
  }
}

export async function notifyClassMembers(params: {
  classId: string;
  excludeUserId?: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl: string;
}) {
  const admin = createAdminClient();
  const { data: members } = await admin
    .from('class_members')
    .select('student_id')
    .eq('class_id', params.classId);

  if (!members || members.length === 0) return;

  const rows = members
    .filter((m) => m.student_id !== params.excludeUserId)
    .map((m) => ({
      user_id: m.student_id,
      type: params.type,
      title: params.title,
      message: params.message,
      link_url: params.linkUrl,
    }));

  if (rows.length > 0) {
    const { error } = await admin.from('notifications').insert(rows);
    if (error) {
      console.error('notifyClassMembers error:', error);
    }
  }
}
