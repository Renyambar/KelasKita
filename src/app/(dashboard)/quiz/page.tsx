import { requireAuthenticatedProfile } from '@/services/auth-helper';
import {
  QuizLobbyClient,
  type PracticeQuizRow,
} from '@/components/quiz/QuizLobbyClient';
import type { QuizAttempt } from '@/types';

export default async function QuizPage({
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

  let gameQuery = supabase
    .from('quiz_games')
    .select('*, classes(id, name), quiz_questions(id)')
    .order('created_at', { ascending: false });

  let practiceQuery = supabase
    .from('assignments')
    .select(
      '*, classes(id, name, code), assignment_questions(id), assignment_submissions(id, completed_all, student_id)'
    )
    .eq('assignment_type', 'quiz')
    .order('created_at', { ascending: false });

  if (classId && classId !== 'ALL') {
    gameQuery = gameQuery.eq('class_id', classId);
    practiceQuery = practiceQuery.eq('class_id', classId);
  }

  const [{ data: games }, { data: practiceRes, error: practiceErr }] =
    await Promise.all([gameQuery, practiceQuery]);

  // Fallback jika migration 0004 belum dijalankan (kolom assignment_type belum ada)
  const practiceData = practiceErr
    ? (
        await (classId && classId !== 'ALL'
          ? supabase
              .from('assignments')
              .select(
                '*, classes(id, name, code), assignment_questions(id), assignment_submissions(id, completed_all, student_id)'
              )
              .eq('class_id', classId)
              .order('created_at', { ascending: false })
          : supabase
              .from('assignments')
              .select(
                '*, classes(id, name, code), assignment_questions(id), assignment_submissions(id, completed_all, student_id)'
              )
              .order('created_at', { ascending: false }))
      ).data
    : practiceRes;

  const gameIds = (games || []).map((g: any) => g.id);

  const [{ data: attempts }, { data: myPassedAnswers }] = await Promise.all([
    gameIds.length > 0
      ? supabase
          .from('quiz_attempts')
          .select(
            '*, student:profiles!quiz_attempts_student_id_fkey(id, full_name), game:quiz_games(id, title)'
          )
          .in('game_id', gameIds)
          .eq('status', 'finished')
          .order('score', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
    profile.role === 'siswa'
      ? supabase
          .from('assignment_answers')
          .select('question_id, is_passed, submission:assignment_submissions(assignment_id)')
          .eq('student_id', profile.id)
          .eq('is_passed', true)
      : Promise.resolve({ data: [] }),
  ]);

  const passedCountByQuiz = new Map<string, number>();
  (myPassedAnswers || []).forEach((a: any) => {
    const asgId = a.submission?.assignment_id;
    if (asgId) {
      passedCountByQuiz.set(asgId, (passedCountByQuiz.get(asgId) || 0) + 1);
    }
  });

  const formattedGames = (games || []).map((g: any) => ({
    ...g,
    questionCount: (g.quiz_questions || []).length,
  }));

  const practiceQuizzes: PracticeQuizRow[] = (practiceData || [])
    .filter((a: any) => (a.assignment_questions || []).length > 0)
    .map((a: any) => {
      const mySub = (a.assignment_submissions || []).find(
        (s: any) => s.student_id === profile.id
      );
      return {
        ...a,
        questionCount: (a.assignment_questions || []).length,
        passedCount: passedCountByQuiz.get(a.id) || 0,
        completedAll: !!mySub?.completed_all,
      };
    });

  return (
    <QuizLobbyClient
      role={profile.role}
      classes={classes || []}
      games={formattedGames}
      practiceQuizzes={practiceQuizzes}
      topAttempts={(attempts || []) as QuizAttempt[]}
    />
  );
}
