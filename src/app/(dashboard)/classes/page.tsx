import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { ClassesClient } from '@/components/classes/ClassesClient';
import type { ClassRoom } from '@/types';

export default async function ClassesPage() {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: classes } = await supabase
    .from('classes')
    .select('*, teacher:profiles!classes_teacher_id_fkey(id, full_name, email), class_members(count)')
    .order('created_at', { ascending: false });

  const formatted: ClassRoom[] = (classes || []).map((c: any) => ({
    ...c,
    member_count: c.class_members?.[0]?.count ?? 0,
  }));

  return <ClassesClient role={profile.role} classes={formatted} />;
}
