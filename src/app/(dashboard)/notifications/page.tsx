import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { NotificationsClient } from '@/components/notifications/NotificationsClient';
import type { NotificationItem } from '@/types';

export default async function NotificationsPage() {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: notifications } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <NotificationsClient
      notifications={(notifications || []) as NotificationItem[]}
    />
  );
}
