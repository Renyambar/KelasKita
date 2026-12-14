import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { ProfileClient } from '@/components/gamification/ProfileClient';
import type { Badge, ExpTransaction, UserBadge } from '@/types';

export default async function ProfilePage() {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const [{ data: allBadges }, { data: userBadges }, { data: expHistory }] =
    await Promise.all([
      supabase.from('badges').select('*').order('created_at', { ascending: true }),
      supabase.from('user_badges').select('*').eq('user_id', profile.id),
      supabase
        .from('exp_transactions')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

  return (
    <ProfileClient
      profile={profile}
      allBadges={(allBadges || []) as Badge[]}
      userBadges={(userBadges || []) as UserBadge[]}
      expHistory={(expHistory || []) as ExpTransaction[]}
    />
  );
}
