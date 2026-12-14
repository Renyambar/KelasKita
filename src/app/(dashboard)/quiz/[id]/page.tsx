import { notFound } from 'next/navigation';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { QuizPlayClient } from '@/components/quiz/QuizPlayClient';
import type { QuizGame, QuizQuestionPublic } from '@/types';

export default async function QuizPlayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requireAuthenticatedProfile();

  const { data: game } = await supabase
    .from('quiz_games')
    .select('*, classes(id, name)')
    .eq('id', id)
    .single();

  if (!game) {
    notFound();
  }

  // Hanya kolom publik yang diambil (correct_option_index tetap di server)
  const { data: questions } = await supabase
    .from('quiz_questions')
    .select('id, game_id, question_order, prompt, options, hint')
    .eq('game_id', id)
    .order('question_order', { ascending: true });

  return (
    <QuizPlayClient
      game={game as QuizGame}
      questions={(questions || []) as QuizQuestionPublic[]}
    />
  );
}
