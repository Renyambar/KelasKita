import { MIN_PASS_SCORE } from '@/lib/constants/gamification';
import type { QuestionType, QuizRank } from '@/types';

export interface GradeResult {
  score: number;
  isPassed: boolean;
  feedback: string;
}

export function gradeAssignmentQuestion(
  question: {
    question_type: QuestionType;
    correct_answer: string;
    grading_keywords: string[];
    hint: string;
  },
  rawAnswer: string,
  passingScore: number = MIN_PASS_SCORE
): GradeResult {
  const ans = rawAnswer.trim();
  if (!ans) {
    return {
      score: 0,
      isPassed: false,
      feedback: 'Jawaban tidak boleh kosong.',
    };
  }

  if (question.question_type === 'mcq') {
    const isCorrect = ans === question.correct_answer.trim();
    const score = isCorrect ? 100 : 40;
    return {
      score,
      isPassed: score >= passingScore,
      feedback: isCorrect
        ? 'Luar biasa! Jawaban pilihan ganda kamu benar.'
        : `Belum tepat. Petunjuk: ${question.hint || 'Periksa kembali perhitunganmu.'}`,
    };
  }

  if (question.question_type === 'short') {
    const lower = ans.toLowerCase();
    const keys = question.grading_keywords || [];
    const matched =
      keys.length > 0
        ? keys.some((k) => lower.includes(k.toLowerCase()))
        : lower === question.correct_answer.trim().toLowerCase();
    const score = matched ? 100 : 50;
    return {
      score,
      isPassed: score >= passingScore,
      feedback: matched
        ? 'Jawaban singkat tepat sekali!'
        : `Belum sesuai kunci. Petunjuk: ${question.hint || 'Periksa kembali jawabanmu.'}`,
    };
  }

  // Esai: evaluasi awal berbasis kata kunci (tetap dapat diubah manual oleh guru)
  const lower = ans.toLowerCase();
  const keys = question.grading_keywords || [];
  if (keys.length === 0) {
    const score = ans.length >= 20 ? 90 : 65;
    return {
      score,
      isPassed: score >= passingScore,
      feedback:
        score >= passingScore
          ? 'Penjelasan sudah cukup baik dan lengkap. Menunggu tinjauan akhir guru jika diperlukan.'
          : 'Penjelasan terlalu singkat. Tambahkan detail minimal 20 karakter.',
    };
  }

  let hits = 0;
  for (const k of keys) {
    if (lower.includes(k.toLowerCase())) hits += 1;
  }

  const ratio = hits / Math.min(keys.length, 3);
  if (ratio >= 0.9 && ans.length >= 25) {
    return {
      score: 95,
      isPassed: 95 >= passingScore,
      feedback: 'Sangat baik! Konsep utama dan kata kunci sudah tercakup.',
    };
  }

  if (ratio >= 0.6 && ans.length >= 15) {
    return {
      score: 85,
      isPassed: 85 >= passingScore,
      feedback: `Bagus! Penjelasanmu sudah memenuhi standar kelulusan ≥ ${passingScore}.`,
    };
  }

  if (hits >= 1) {
    return {
      score: 70,
      isPassed: false,
      feedback: `Hampir lulus! Lengkapi penjelasanmu. Petunjuk: ${question.hint || 'Jelaskan lebih rinci.'}`,
    };
  }

  return {
    score: 45,
    isPassed: false,
    feedback: `Belum mencakup konsep inti. Petunjuk: ${question.hint || 'Baca kembali materi.'}`,
  };
}

export function computeQuizPoints(
  isCorrect: boolean,
  timeLeftSeconds: number,
  newStreak: number
): number {
  if (!isCorrect) return 0;
  const clampedTime = Math.max(0, Math.min(120, Math.floor(timeLeftSeconds)));
  const streakBonus = newStreak >= 2 ? newStreak * 20 : 0;
  return 100 + clampedTime * 5 + streakBonus;
}

export function computeQuizRank(accuracy: number): QuizRank {
  if (accuracy >= 90) return 'S';
  if (accuracy >= 75) return 'A';
  if (accuracy >= 50) return 'B';
  return 'C';
}

export function computeQuizExpAward(
  baseExpReward: number,
  accuracy: number
): number {
  return Math.max(10, Math.round((Math.max(0, baseExpReward) * accuracy) / 100));
}
