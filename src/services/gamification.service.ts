import { createAdminClient } from '@/lib/supabase/admin';
import { BADGE_CODES, MIN_PASS_SCORE } from '@/lib/constants/gamification';
import { createNotification } from './notification.service';

export type ExpSourceType =
  | 'material'
  | 'video'
  | 'assignment_question'
  | 'assignment_bonus'
  | 'quiz_game'
  | 'forum'
  | 'orientation'
  | 'admin';

export async function awardExpIdempotent(params: {
  userId: string;
  amount: number;
  reason: string;
  sourceType: ExpSourceType;
  sourceId: string;
  idempotencyKey: string;
}) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('award_exp_idempotent', {
    p_user_id: params.userId,
    p_amount: params.amount,
    p_reason: params.reason,
    p_source_type: params.sourceType,
    p_source_id: params.sourceId,
    p_idempotency_key: params.idempotencyKey,
  });

  if (error) {
    console.error('awardExpIdempotent error:', error);
    return { awarded: false, error: error.message };
  }

  return data as {
    awarded: boolean;
    amount?: number;
    total_exp?: number;
    old_level?: number;
    new_level?: number;
    leveled_up?: boolean;
  };
}

/**
 * Mengevaluasi pencapaian 6 badge utama berdasarkan data aktual database.
 */
export async function syncStudentBadges(userId: string) {
  const admin = createAdminClient();

  const [
    { data: profile },
    { data: allBadges },
    { data: existingUserBadges },
    { data: answers },
    { data: submissions },
    { data: quizAttempts },
    { data: videoProgs },
    { count: postCount },
    { count: replyCount },
  ] = await Promise.all([
    admin.from('profiles').select('id, role, max_streak').eq('id', userId).single(),
    admin.from('badges').select('id, code, name'),
    admin.from('user_badges').select('badge_id').eq('user_id', userId),
    admin.from('assignment_answers').select('score').eq('student_id', userId),
    admin.from('assignment_submissions').select('completed_all').eq('student_id', userId),
    admin.from('quiz_attempts').select('rank, accuracy').eq('student_id', userId).eq('status', 'finished'),
    admin.from('video_progress').select('is_completed').eq('student_id', userId).eq('is_completed', true),
    admin.from('forum_posts').select('id', { count: 'exact', head: true }).eq('author_id', userId),
    admin.from('forum_replies').select('id', { count: 'exact', head: true }).eq('author_id', userId),
  ]);

  if (!profile || profile.role !== 'siswa' || !allBadges) return [];

  const unlockedMap: Record<string, boolean> = {
    [BADGE_CODES.PERFECT_PASS]: (answers || []).some((a) => a.score >= MIN_PASS_SCORE),
    [BADGE_CODES.ASSIGNMENT_CONQUEROR]: (submissions || []).some((s) => s.completed_all),
    [BADGE_CODES.QUIZ_KING]: (quizAttempts || []).some(
      (q) => q.rank === 'S' || q.accuracy >= 80
    ),
    [BADGE_CODES.STREAK_MASTER]: (profile.max_streak || 0) >= 3,
    [BADGE_CODES.DEDICATED_VIEWER]: (videoProgs || []).length > 0,
    [BADGE_CODES.ACTIVE_DISCUSSER]: (postCount || 0) + (replyCount || 0) > 0,
  };

  const ownedSet = new Set((existingUserBadges || []).map((ub) => ub.badge_id));
  const newlyEarned: string[] = [];

  for (const badge of allBadges) {
    if (unlockedMap[badge.code] && !ownedSet.has(badge.id)) {
      const { error } = await admin.from('user_badges').insert({
        user_id: userId,
        badge_id: badge.id,
      });
      if (!error) {
        newlyEarned.push(badge.name);
        await createNotification({
          userId,
          type: 'gamification',
          title: `Lencana Baru: ${badge.name}!`,
          message: `Selamat, kamu berhasil membuka lencana "${badge.name}".`,
          linkUrl: '/profile',
        });
      }
    }
  }

  return newlyEarned;
}
