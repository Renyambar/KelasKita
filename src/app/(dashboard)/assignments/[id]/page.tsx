import { notFound, redirect } from 'next/navigation';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import {
  TextAssignmentDetailClient,
  type TeacherVideoSubmissionRow,
} from '@/components/assignments/TextAssignmentDetailClient';
import type {
  Assignment,
  AssignmentComment,
  AssignmentSubmission,
} from '@/types';

export default async function AssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: assignment } = await supabase
    .from('assignments')
    .select('*, classes(id, name, code)')
    .eq('id', id)
    .single();

  if (!assignment) {
    notFound();
  }

  // Jika item bertipe 'quiz' (eks-Tugas Bertahap), arahkan ke halaman Quiz Bertahap
  if (assignment.assignment_type === 'quiz') {
    redirect(`/quiz/practice/${assignment.id}`);
  }

  if (profile.role === 'guru') {
    const [{ data: members }, { data: submissions }] = await Promise.all([
      supabase
        .from('class_members')
        .select('student:profiles!class_members_student_id_fkey(id, full_name, email)')
        .eq('class_id', assignment.class_id),
      supabase
        .from('assignment_submissions')
        .select('*')
        .eq('assignment_id', id),
    ]);

    const subIds = (submissions || []).map((s: any) => s.id);
    const { data: comments } =
      subIds.length > 0
        ? await supabase
            .from('assignment_comments')
            .select('*, author:profiles!assignment_comments_author_id_fkey(id, full_name, role)')
            .in('submission_id', subIds)
            .order('created_at', { ascending: true })
        : { data: [] };

    const subByStudent = new Map(
      (submissions || []).map((s: any) => [s.student_id, s as AssignmentSubmission])
    );

    const teacherRows: TeacherVideoSubmissionRow[] = (members || []).map((m: any) => {
      const student = m.student;
      const sub = subByStudent.get(student.id) ?? null;
      const rowComments = sub
        ? ((comments || []).filter((c: any) => c.submission_id === sub.id) as AssignmentComment[])
        : [];
      return {
        studentId: student.id,
        studentName: student.full_name,
        studentEmail: student.email,
        submission: sub,
        comments: rowComments,
      };
    });

    return (
      <TextAssignmentDetailClient
        role={profile.role}
        assignment={assignment as Assignment}
        mySubmission={null}
        myComments={[]}
        teacherRows={teacherRows}
      />
    );
  }

  const { data: submission } = await supabase
    .from('assignment_submissions')
    .select('*')
    .eq('assignment_id', id)
    .eq('student_id', profile.id)
    .maybeSingle();

  const { data: myComments } = submission
    ? await supabase
        .from('assignment_comments')
        .select('*, author:profiles!assignment_comments_author_id_fkey(id, full_name, role)')
        .eq('submission_id', submission.id)
        .order('created_at', { ascending: true })
    : { data: [] };

  return (
    <TextAssignmentDetailClient
      role={profile.role}
      assignment={assignment as Assignment}
      mySubmission={(submission as AssignmentSubmission) ?? null}
      myComments={(myComments || []) as AssignmentComment[]}
      teacherRows={[]}
    />
  );
}
