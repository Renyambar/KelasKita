'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  computeQuizExpAward,
  computeQuizPoints,
  computeQuizRank,
} from '@/lib/utils/grading';
import { quizGameCreateSchema } from '@/lib/validations/schemas';
import { requireAuthenticatedProfile } from './auth-helper';
import { awardExpIdempotent, syncStudentBadges } from './gamification.service';
import { notifyClassMembers } from './notification.service';

export async function createQuizGameAction(payload: unknown) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat membuat Quiz Game.' };
  }

  const parsed = quizGameCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data Quiz Game tidak valid.',
    };
  }

  const { data: cls } = await supabase
    .from('classes')
    .select('id, name')
    .eq('id', parsed.data.classId)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Kelas tidak ditemukan.' };
  }

  const { data: game, error: gameErr } = await supabase
    .from('quiz_games')
    .insert({
      class_id: parsed.data.classId,
      title: parsed.data.title,
      category: parsed.data.category,
      difficulty: parsed.data.difficulty,
      time_per_question: parsed.data.timePerQuestion,
      exp_reward: parsed.data.expReward,
      gradient: 'from-indigo-600 via-blue-600 to-cyan-600',
      created_by: profile.id,
    })
    .select()
    .single();

  if (gameErr || !game) {
    return { success: false, message: gameErr?.message || 'Gagal membuat Quiz Game.' };
  }

  const qRows = parsed.data.questions.map((q, idx) => ({
    game_id: game.id,
    question_order: idx + 1,
    prompt: q.prompt,
    options: q.options,
    correct_option_index: q.correctOptionIndex,
    hint: q.hint,
  }));

  const { error: qErr } = await supabase.from('quiz_questions').insert(qRows);
  if (qErr) {
    return { success: false, message: qErr.message };
  }

  await notifyClassMembers({
    classId: parsed.data.classId,
    excludeUserId: profile.id,
    type: 'assignment',
    title: `Quiz Game Baru: ${game.title}`,
    message: `Uji kecepatanmu di ${cls.name} (+${game.exp_reward} EXP).`,
    linkUrl: `/quiz/${game.id}`,
  });

  revalidatePath('/quiz');
  return { success: true, message: `Quiz Game "${game.title}" berhasil diterbitkan!` };
}

export async function deleteQuizGameAction(gameId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const { error } = await supabase
    .from('quiz_games')
    .delete()
    .eq('id', gameId)
    .eq('created_by', profile.id);

  if (error) return { success: false, message: error.message };
  revalidatePath('/quiz');
  return { success: true, message: 'Quiz Game berhasil dihapus.' };
}

export async function startQuizAttemptAction(gameId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: game } = await supabase
    .from('quiz_games')
    .select('id, time_per_question')
    .eq('id', gameId)
    .single();

  if (!game) {
    return { success: false, message: 'Quiz Game tidak ditemukan atau akses ditolak.' };
  }

  const admin = createAdminClient();
  const { data: attempt, error } = await admin
    .from('quiz_attempts')
    .insert({
      game_id: game.id,
      student_id: profile.id,
      status: 'in_progress',
      lives_remaining: 3,
      current_streak: 0,
      max_streak: 0,
      score: 0,
      powerups_used: { fifty: false, extraTime: false, hint: false },
    })
    .select()
    .single();

  if (error || !attempt) {
    return { success: false, message: error?.message || 'Gagal memulai sesi Quiz Game.' };
  }

  return { success: true, attemptId: attempt.id };
}

/**
 * Mengaktifkan Power-Up 50:50 di server (menghasilkan 2 index opsi salah tanpa membocorkan kunci).
 */
export async function useQuizPowerupAction(params: {
  attemptId: string;
  questionId: string;
  type: 'fifty' | 'extraTime' | 'hint';
}) {
  const { profile } = await requireAuthenticatedProfile();
  const admin = createAdminClient();

  const { data: attempt } = await admin
    .from('quiz_attempts')
    .select('*')
    .eq('id', params.attemptId)
    .eq('student_id', profile.id)
    .eq('status', 'in_progress')
    .single();

  if (!attempt) {
    return { success: false, message: 'Sesi permainan tidak aktif.' };
  }

  const powerups = (attempt.powerups_used || {
    fifty: false,
    extraTime: false,
    hint: false,
  }) as Record<string, boolean>;

  if (powerups[params.type]) {
    return { success: false, message: 'Power-up ini sudah digunakan pada sesi ini.' };
  }

  powerups[params.type] = true;
  await admin
    .from('quiz_attempts')
    .update({ powerups_used: powerups })
    .eq('id', attempt.id);

  if (params.type === 'fifty') {
    const { data: question } = await admin
      .from('quiz_questions')
      .select('options, correct_option_index')
      .eq('id', params.questionId)
      .single();

    if (!question) {
      return { success: false, message: 'Soal tidak ditemukan.' };
    }

    const opts = (question.options || []) as string[];
    const wrongIndices = opts
      .map((_, i) => i)
      .filter((i) => i !== question.correct_option_index)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);

    return { success: true, hiddenOptions: wrongIndices };
  }

  return { success: true };
}

/**
 * Memproses jawaban per soal Quiz Game di server (validasi kunci, nyawa, streak, dan poin).
 */
export async function submitQuizAnswerAction(params: {
  attemptId: string;
  questionId: string;
  selectedOptionIndex: number;
  timeLeftSeconds: number;
}) {
  const { profile } = await requireAuthenticatedProfile();
  const admin = createAdminClient();

  const { data: attempt } = await admin
    .from('quiz_attempts')
    .select('*, game:quiz_games(id, title, exp_reward, time_per_question)')
    .eq('id', params.attemptId)
    .eq('student_id', profile.id)
    .eq('status', 'in_progress')
    .single();

  if (!attempt) {
    return { success: false, message: 'Sesi permainan tidak ditemukan atau sudah selesai.' };
  }

  const [{ data: question }, { data: allQuestions }, { data: existingAnswers }] =
    await Promise.all([
      admin
        .from('quiz_questions')
        .select('*')
        .eq('id', params.questionId)
        .eq('game_id', attempt.game_id)
        .single(),
      admin
        .from('quiz_questions')
        .select('id')
        .eq('game_id', attempt.game_id),
      admin
        .from('quiz_attempt_answers')
        .select('question_id, is_correct')
        .eq('attempt_id', attempt.id),
    ]);

  if (!question) {
    return { success: false, message: 'Soal quiz tidak ditemukan.' };
  }

  if ((existingAnswers || []).some((a) => a.question_id === question.id)) {
    return { success: false, message: 'Soal ini sudah dijawab.' };
  }

  const isCorrect = params.selectedOptionIndex === question.correct_option_index;
  const newStreak = isCorrect ? attempt.current_streak + 1 : 0;
  const newMaxStreak = Math.max(attempt.max_streak, newStreak);
  const newLives = isCorrect ? attempt.lives_remaining : Math.max(0, attempt.lives_remaining - 1);
  const pointsEarned = computeQuizPoints(
    isCorrect,
    params.timeLeftSeconds,
    newStreak
  );
  const newScore = attempt.score + pointsEarned;

  await admin.from('quiz_attempt_answers').insert({
    attempt_id: attempt.id,
    question_id: question.id,
    selected_option_index: params.selectedOptionIndex,
    is_correct: isCorrect,
    time_taken_seconds: Math.max(
      0,
      (attempt.game.time_per_question || 20) - Math.max(0, Math.floor(params.timeLeftSeconds))
    ),
    points_earned: pointsEarned,
  });

  const totalQuestions = Math.max(1, (allQuestions || []).length);
  const answeredCount = (existingAnswers || []).length + 1;
  const shouldFinish = newLives <= 0 || answeredCount >= totalQuestions;

  let accuracy = 0;
  let rank: 'S' | 'A' | 'B' | 'C' | null = null;
  let expAwarded = 0;

  if (shouldFinish) {
    const correctCount =
      (existingAnswers || []).filter((a) => a.is_correct).length + (isCorrect ? 1 : 0);
    accuracy = Math.round((correctCount / totalQuestions) * 100);
    rank = computeQuizRank(accuracy);

    if (profile.role === 'siswa') {
      expAwarded = computeQuizExpAward(attempt.game.exp_reward, accuracy);

      if (newMaxStreak > (profile.max_streak || 0)) {
        await admin
          .from('profiles')
          .update({ max_streak: newMaxStreak })
          .eq('id', profile.id);
      }

      await awardExpIdempotent({
        userId: profile.id,
        amount: expAwarded,
        reason: `Bermain Quiz Game: ${attempt.game.title} (Rank ${rank})`,
        sourceType: 'quiz_game',
        sourceId: attempt.id,
        idempotencyKey: `quiz_attempt:${attempt.id}`,
      });
      await syncStudentBadges(profile.id);
    }
  }

  await admin
    .from('quiz_attempts')
    .update({
      lives_remaining: newLives,
      current_streak: newStreak,
      max_streak: newMaxStreak,
      score: newScore,
      status: shouldFinish ? 'finished' : 'in_progress',
      accuracy: shouldFinish ? accuracy : 0,
      rank,
      exp_awarded: expAwarded,
      finished_at: shouldFinish ? new Date().toISOString() : null,
    })
    .eq('id', attempt.id);

  if (shouldFinish) {
    revalidatePath('/quiz');
    revalidatePath(`/quiz/${attempt.game_id}`);
    revalidatePath('/dashboard');
    revalidatePath('/leaderboard');
    revalidatePath('/profile');
  }

  return {
    success: true,
    isCorrect,
    correctOptionIndex: question.correct_option_index,
    pointsEarned,
    score: newScore,
    livesRemaining: newLives,
    currentStreak: newStreak,
    maxStreak: newMaxStreak,
    finished: shouldFinish,
    accuracy,
    rank,
    expAwarded,
  };
}
