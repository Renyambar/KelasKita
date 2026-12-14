'use server';

import { revalidatePath } from 'next/cache';
import { requireAuthenticatedProfile } from './auth-helper';

export async function markNotificationReadAction(notificationId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', profile.id);

  revalidatePath('/notifications');
  revalidatePath('/', 'layout');
}

export async function markAllNotificationsReadAction() {
  const { supabase, profile } = await requireAuthenticatedProfile();
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', profile.id)
    .eq('is_read', false);

  revalidatePath('/notifications');
  revalidatePath('/', 'layout');
}
