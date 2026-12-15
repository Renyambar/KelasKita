import { requireAuthenticatedProfile } from '@/services/auth-helper';
import {
  AssignmentsClient,
  type TextAssignmentRow,
} from '@/components/assignments/AssignmentsClient';

export default async function AssignmentsPage({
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
    .from('assignments')
    .select(
      '*, classes(id, name, code), assignment_submissions(id, student_id, video_url, score)'
    )
    .eq('assignment_type', 'task')
    .order('created_at', { ascending: false });

  if (classId && classId !== 'ALL') {
    query = query.eq('class_id', classId);
  }

  const { data: assignments, error } = await query;

  const migrationPending = Boolean(
    error && error.message.toLowerCase().includes('assignment_type')
  );

  const rows: TextAssignmentRow[] = (assignments || []).map((a: any) => {
    const subs = (a.assignment_submissions || []) as any[];
    const mySub = subs.find((s) => s.student_id === profile.id);
    const validSubs = subs.filter((s) => Boolean(s.video_url));
    return {
      ...a,
      submitted: !!mySub,
      submissionCount: validSubs.length,
      myScore: mySub?.score ?? null,
      hasVideo: Boolean(mySub?.video_url),
    };
  });

  return (
    <AssignmentsClient
      role={profile.role}
      classes={classes || []}
      assignments={rows}
      migrationPending={migrationPending}
    />
  );
}
