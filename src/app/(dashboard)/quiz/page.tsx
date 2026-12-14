import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { QuizLobbyClient } from '@/components/quiz/QuizLobbyClient';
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

  if (classId && classId !== 'ALL') {
    gameQuery = gameQuery.eq('class_id', classId);
  }

  const { data: games } = await gameQuery;
  const gameIds = (games || []).map((g: any) => g.id);

  const { data: attempts } =
    gameIds.length > 0
      ? await supabase
          .from('quiz_attempts')
          .select(
            '*, student:profiles!quiz_attempts_student_id_fkey(id, full_name), game:quiz_games(id, title)'
          )
          .in('game_id', gameIds)
          .eq('status', 'finished')
          .order('score', { ascending: false })
          .limit(10)
      : { data: [] };

  const formattedGames = (games || []).map((g: any) => ({
    ...g,
    questionCount: (g.quiz_questions || []).length,
  }));

  return (
    <QuizLobbyClient
      role={profile.role}
      classes={classes || []}
      games={formattedGames}
      topAttempts={(attempts || []) as QuizAttempt[]}
    />
  );
}
