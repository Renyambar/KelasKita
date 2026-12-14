import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { ForumClient } from '@/components/forum/ForumClient';
import type { ForumPost } from '@/types';

export default async function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const { classId } = await searchParams;
  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: classes } = await supabase
    .from('classes')
    .select('id, name')
    .order('name', { ascending: true });

  let query = supabase
    .from('forum_posts')
    .select(
      '*, classes(id, name), author:profiles!forum_posts_author_id_fkey(id, full_name, role), replies:forum_replies(*, author:profiles!forum_replies_author_id_fkey(id, full_name, role))'
    )
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (classId && classId !== 'ALL') {
    query = query.eq('class_id', classId);
  }

  const { data: posts } = await query;

  return (
    <ForumClient
      currentUserId={profile.id}
      role={profile.role}
      classes={classes || []}
      posts={(posts || []) as ForumPost[]}
    />
  );
}
