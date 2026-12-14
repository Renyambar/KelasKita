import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { MaterialsClient } from '@/components/materials/MaterialsClient';
import type { Material } from '@/types';

export default async function MaterialsPage({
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
    .from('materials')
    .select(
      '*, classes(id, name, code), creator:profiles!materials_created_by_fkey(id, full_name), attachments:material_attachments(*)'
    )
    .order('created_at', { ascending: false });

  if (classId && classId !== 'ALL') {
    query = query.eq('class_id', classId);
  }

  const [{ data: materials }, { data: completions }] = await Promise.all([
    query,
    profile.role === 'siswa'
      ? supabase
          .from('material_completions')
          .select('material_id')
          .eq('student_id', profile.id)
      : Promise.resolve({ data: [] as { material_id: string }[] }),
  ]);

  const completedIds = new Set((completions || []).map((c) => c.material_id));
  const formatted: Material[] = (materials || []).map((m: any) => ({
    ...m,
    is_completed: completedIds.has(m.id),
  }));

  return (
    <MaterialsClient
      role={profile.role}
      classes={classes || []}
      materials={formatted}
    />
  );
}
