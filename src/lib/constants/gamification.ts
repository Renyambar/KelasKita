export interface LevelConfig {
  level: number;
  title: string;
  minExp: number;
  color: string;
}

export const MIN_PASS_SCORE = 85;
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export const LEVELS: LevelConfig[] = [
  { level: 1, title: 'Pemula Semangat', minExp: 0, color: 'from-slate-500 to-slate-600' },
  { level: 2, title: 'Penjelajah Ilmu', minExp: 100, color: 'from-emerald-500 to-teal-600' },
  { level: 3, title: 'Bintang Kelas', minExp: 200, color: 'from-indigo-500 to-blue-600' },
  { level: 4, title: 'Ahli Strategi', minExp: 350, color: 'from-violet-500 to-purple-600' },
  { level: 5, title: 'Master KelasKita', minExp: 550, color: 'from-amber-500 to-orange-600' },
];

export const BADGE_CODES = {
  PERFECT_PASS: 'lulus-sempurna',
  ASSIGNMENT_CONQUEROR: 'penakluk-tugas',
  QUIZ_KING: 'raja-quiz-game',
  STREAK_MASTER: 'streak-master',
  DEDICATED_VIEWER: 'penonton-tekun',
  ACTIVE_DISCUSSER: 'aktif-berdiskusi',
} as const;

export const CLASS_GRADIENTS = [
  'from-indigo-600 to-blue-600',
  'from-emerald-600 to-teal-600',
  'from-violet-600 to-purple-600',
  'from-amber-500 to-orange-600',
] as const;

export function getLevelInfo(totalExp: number) {
  const exp = Math.max(0, totalExp || 0);
  let current = LEVELS[0];
  let next: LevelConfig | null = LEVELS[1];

  for (let i = 0; i < LEVELS.length; i++) {
    if (exp >= LEVELS[i].minExp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }

  const progress = next
    ? Math.min(100, Math.round(((exp - current.minExp) / (next.minExp - current.minExp)) * 100))
    : 100;

  return { current, next, progress, exp };
}
