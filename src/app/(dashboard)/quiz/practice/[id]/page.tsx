import { notFound } from 'next/navigation';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import {
  AssignmentDetailClient,
  type TeacherMonitorRow,
} from '@/components/assignments/AssignmentDetailClient';
import type {
  Assignment,
  AssignmentAnswer,
  AssignmentQuestionPublic,
  AssignmentSubmission,
} from '@/types';

export default async function QuizPracticeDetailPage({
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

  // Hanya kolom publik yang di-select (kunci jawaban & grading_keywords tidak pernah dikirim ke browser)
  const { data: questions } = await supabase
    .from('assignment_questions')
    .select('id, assignment_id, question_order, question_type, prompt, options, hint')
    .eq('assignment_id', id)
    .order('question_order', { ascending: true });

  if (profile.role === 'guru') {
    const [{ data: members }, { data: submissions }, { data: answers }] =
      await Promise.all([
        supabase
          .from('class_members')
          .select('student:profiles!class_members_student_id_fkey(id, full_name, email)')
          .eq('class_id', assignment.class_id),
        supabase
          .from('assignment_submissions')
          .select('*')
          .eq('assignment_id', id),
        supabase
          .from('assignment_answers')
          .select('*, submission:assignment_submissions!inner(assignment_id)')
          .eq('submission.assignment_id', id),
      ]);

    const subByStudent = new Map(
      (submissions || []).map((s: any) => [s.student_id, s])
    );

    const monitorRows: TeacherMonitorRow[] = (members || []).map((m: any) => {
      const student = m.student;
      const sub = subByStudent.get(student.id);
      const ansRecord: Record<string, AssignmentAnswer> = {};
      (answers || [])
        .filter((a: any) => a.student_id === student.id)
        .forEach((a: any) => {
          ansRecord[a.question_id] = a;
        });

      return {
        studentId: student.id,
        studentName: student.full_name,
        studentEmail: student.email,
        highestUnlockedOrder: sub?.highest_unlocked_order || 1,
        completedAll: !!sub?.completed_all,
        answersByQuestionId: ansRecord,
      };
    });

    return (
      <AssignmentDetailClient
        role={profile.role}
        assignment={assignment as Assignment}
        questions={(questions || []) as AssignmentQuestionPublic[]}
        mySubmission={null}
        myAnswers={[]}
        teacherMonitorRows={monitorRows}
      />
    );
  }

  const { data: submission } = await supabase
    .from('assignment_submissions')
    .select('*')
    .eq('assignment_id', id)
    .eq('student_id', profile.id)
    .maybeSingle();

  const { data: myAnswers } = submission
    ? await supabase
        .from('assignment_answers')
        .select('*')
        .eq('submission_id', submission.id)
    : { data: [] };

  return (
    <AssignmentDetailClient
      role={profile.role}
      assignment={assignment as Assignment}
      questions={(questions || []) as AssignmentQuestionPublic[]}
      mySubmission={(submission as AssignmentSubmission) ?? null}
      myAnswers={(myAnswers || []) as AssignmentAnswer[]}
      teacherMonitorRows={[]}
    />
  );
}
