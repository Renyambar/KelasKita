import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { AssignmentsClient } from '@/components/assignments/AssignmentsClient';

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
      '*, classes(id, name, code), assignment_questions(id), assignment_submissions(id, completed_all, student_id)'
    )
    .order('created_at', { ascending: false });

  if (classId && classId !== 'ALL') {
    query = query.eq('class_id', classId);
  }

  const { data: assignments } = await query;

  // Hitung soal yang sudah lulus untuk siswa
  const { data: myPassedAnswers } =
    profile.role === 'siswa'
      ? await supabase
          .from('assignment_answers')
          .select('question_id, is_passed, submission:assignment_submissions(assignment_id)')
          .eq('student_id', profile.id)
          .eq('is_passed', true)
      : { data: [] };

  const passedCountByAssignment = new Map<string, number>();
  (myPassedAnswers || []).forEach((a: any) => {
    const asgId = a.submission?.assignment_id;
    if (asgId) {
      passedCountByAssignment.set(asgId, (passedCountByAssignment.get(asgId) || 0) + 1);
    }
  });

  const rows = (assignments || []).map((a: any) => {
    const mySub = (a.assignment_submissions || []).find(
      (s: any) => s.student_id === profile.id
    );
    return {
      ...a,
      questionCount: (a.assignment_questions || []).length,
      passedCount: passedCountByAssignment.get(a.id) || 0,
      completedAll: !!mySub?.completed_all,
    };
  });

  return (
    <AssignmentsClient
      role={profile.role}
      classes={classes || []}
      assignments={rows}
    />
  );
}
