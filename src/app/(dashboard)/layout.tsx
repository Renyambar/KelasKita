import React, { Suspense } from 'react';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const [{ data: classes }, { count: unreadCount }] = await Promise.all([
    supabase
      .from('classes')
      .select('id, name, code')
      .order('created_at', { ascending: false }),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', profile.id)
      .eq('is_read', false),
  ]);

  return (
    <Suspense fallback={<div className="p-8"><DashboardSkeleton /></div>}>
      <DashboardShell
        profile={profile}
        classes={classes || []}
        unreadNotifications={unreadCount || 0}
      >
        {children}
      </DashboardShell>
    </Suspense>
  );
}
