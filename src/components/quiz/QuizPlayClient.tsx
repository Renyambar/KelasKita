'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowLeft, Flame, Heart, Lightbulb, Play, X } from 'lucide-react';
import type { QuizGame, QuizQuestionPublic, QuizRank } from '@/types';
import {
  startQuizAttemptAction,
  submitQuizAnswerAction,
  useQuizPowerupAction,
} from '@/services/quiz.service';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';

interface QuizPlayClientProps {
  game: QuizGame;
  questions: QuizQuestionPublic[];
}

export function QuizPlayClient({ game, questions }: QuizPlayClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(game.time_per_question || 20);
  const [powerups, setPowerups] = useState({
    fifty: true,
    extraTime: true,
    hint: true,
  });
  const [hiddenOptions, setHiddenOptions] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [locked, setLocked] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [correctIdx, setCorrectIdx] = useState<number | null>(null);
  const [finished, setFinished] = useState<{
    accuracy: number;
    rank: QuizRank | null;
    expAwarded: number;
  } | null>(null);

  const currentQ = questions[qIdx];

  const handleStart = () => {
    startTransition(async () => {
      const res = await startQuizAttemptAction(game.id);
      if (!res.success || !res.attemptId) {
        showToast(res.message || 'Gagal memulai Quiz Game.', 'error');
        return;
      }
      setAttemptId(res.attemptId);
      setQIdx(0);
      setLives(3);
      setStreak(0);
      setMaxStreak(0);
      setScore(0);
      setTimeLeft(game.time_per_question || 20);
      setPowerups({ fifty: true, extraTime: true, hint: true });
      setHiddenOptions([]);
      setShowHint(false);
      setLocked(false);
      setSelectedIdx(null);
      setCorrectIdx(null);
      setFinished(null);
    });
  };

  const submitAnswer = (optIndex: number) => {
    if (!attemptId || !currentQ || locked || finished) return;
    setLocked(true);
    setSelectedIdx(optIndex);

    startTransition(async () => {
      const res = await submitQuizAnswerAction({
        attemptId,
        questionId: currentQ.id,
        selectedOptionIndex: optIndex,
        timeLeftSeconds: timeLeft,
      });

      if (!res.success) {
        showToast(res.message || 'Gagal memproses jawaban.', 'error');
        setLocked(false);
        return;
      }

      setCorrectIdx(res.correctOptionIndex ?? null);
      setScore(res.score ?? score);
      setLives(res.livesRemaining ?? lives);
      setStreak(res.currentStreak ?? 0);
      setMaxStreak(res.maxStreak ?? maxStreak);

      if (res.isCorrect) {
        showToast(
          `Benar! +${res.pointsEarned} Poin${
            (res.currentStreak || 0) >= 2 ? ` (${res.currentStreak}x Streak!)` : ''
          }`,
          'success'
        );
      } else {
        showToast(
          optIndex === -1 ? 'Waktu habis! -1 Nyawa' : 'Jawaban salah! -1 Nyawa',
          'error'
        );
      }

      setTimeout(() => {
        if (res.finished) {
          setFinished({
            accuracy: res.accuracy ?? 0,
            rank: res.rank ?? 'C',
            expAwarded: res.expAwarded ?? 0,
          });
        } else {
          setQIdx((i) => i + 1);
          setTimeLeft(game.time_per_question || 20);
          setHiddenOptions([]);
          setShowHint(false);
          setSelectedIdx(null);
          setCorrectIdx(null);
          setLocked(false);
        }
      }, 1100);
    });
  };

  // Timer hitungan mundur per soal
  useEffect(() => {
    if (!attemptId || finished || locked || !currentQ) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [attemptId, finished, locked, qIdx, currentQ]);

  useEffect(() => {
    if (attemptId && !finished && !locked && currentQ && timeLeft === 0) {
      submitAnswer(-1);
    }
  }, [attemptId, finished, locked, currentQ, timeLeft]);

  const handlePowerup = (type: 'fifty' | 'extraTime' | 'hint') => {
    if (!attemptId || !currentQ || locked || !powerups[type]) return;
    startTransition(async () => {
      const res = await useQuizPowerupAction({
        attemptId,
        questionId: currentQ.id,
        type,
      });
      if (!res.success) {
        showToast(res.message || 'Gagal menggunakan power-up.', 'warning');
        return;
      }
      setPowerups((p) => ({ ...p, [type]: false }));
      if (type === 'fifty' && res.hiddenOptions) {
        setHiddenOptions(res.hiddenOptions);
        showToast('Power-Up 50:50 aktif! 2 jawaban salah dihilangkan.', 'info');
      } else if (type === 'extraTime') {
        setTimeLeft((t) => t + 10);
        showToast('Power-Up +10 Detik aktif!', 'info');
      } else if (type === 'hint') {
        setShowHint(true);
        showToast('Petunjuk dibuka!', 'info');
      }
    });
  };

  if (!attemptId) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <Link
          href="/quiz"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Arena Quiz Game
        </Link>
        <Card className="space-y-5 p-8 text-center">
          <span className="inline-block rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700">
            {game.category} • {game.difficulty}
          </span>
          <h1 className="text-2xl font-black text-slate-800">{game.title}</h1>
          <p className="text-sm text-slate-600">
            {questions.length} Soal • {game.time_per_question} detik/soal • Reward hingga{' '}
            <strong>+{game.exp_reward} EXP</strong>
          </p>
          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 text-xs font-bold text-slate-600">
            <div>3 Nyawa</div>
            <div>Streak Combo</div>
            <div>3 Power-Up</div>
          </div>
          <Button
            size="lg"
            loading={isPending}
            disabled={questions.length === 0}
            onClick={handleStart}
            className="w-full"
          >
            <Play className="h-4 w-4 fill-white" /> Mulai Permainan Sekarang
          </Button>
        </Card>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="mx-auto max-w-xl">
        <Card className="space-y-5 p-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-4xl font-black text-amber-600 shadow">
            {finished.rank}
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">
              Permainan Selesai!
            </p>
            <h2 className="text-2xl font-black text-slate-800">{game.title}</h2>
            {finished.expAwarded > 0 && (
              <p className="mt-1 text-xs font-extrabold text-emerald-600">
                +{finished.expAwarded} EXP ditambahkan ke profilmu!
              </p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-indigo-50 p-3">
              <p className="text-[11px] font-bold text-indigo-500">SKOR</p>
              <p className="text-xl font-black text-indigo-800">{score}</p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3">
              <p className="text-[11px] font-bold text-emerald-500">AKURASI</p>
              <p className="text-xl font-black text-emerald-800">
                {finished.accuracy}%
              </p>
            </div>
            <div className="rounded-2xl bg-rose-50 p-3">
              <p className="text-[11px] font-bold text-rose-500">MAX STREAK</p>
              <p className="text-xl font-black text-rose-800">{maxStreak}x</p>
            </div>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Button onClick={handleStart} loading={isPending}>
              Main Lagi
            </Button>
            <Link
              href="/quiz"
              className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-extrabold text-slate-700 hover:bg-slate-200"
            >
              Kembali ke Arena
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const maxT = game.time_per_question || 20;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-5 py-3.5 text-white shadow">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 ${
                  i < lives
                    ? 'fill-rose-500 text-rose-500'
                    : 'text-slate-600'
                }`}
              />
            ))}
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-slate-900">
            <Flame className="h-3.5 w-3.5" /> {streak}x
          </span>
        </div>

        <div className="text-sm font-black">
          Skor: <span className="text-emerald-400">{score}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-amber-300">{timeLeft}d</span>
          <Link
            href="/quiz"
            className="ml-2 text-slate-400 hover:text-white"
            title="Keluar dari game"
          >
            <X className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full bg-indigo-600 transition-all duration-500"
          style={{ width: `${Math.min(100, (timeLeft / maxT) * 100)}%` }}
        />
      </div>

      {currentQ && (
        <Card className="space-y-6 p-6 sm:p-8">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>
              SOAL {qIdx + 1} / {questions.length}
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={!powerups.fifty || locked}
                onClick={() => handlePowerup('fifty')}
                className={`rounded-lg px-2.5 py-1 font-extrabold ${
                  powerups.fifty
                    ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                    : 'bg-slate-100 text-slate-300'
                }`}
              >
                50:50
              </button>
              <button
                type="button"
                disabled={!powerups.extraTime || locked}
                onClick={() => handlePowerup('extraTime')}
                className={`rounded-lg px-2.5 py-1 font-extrabold ${
                  powerups.extraTime
                    ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                    : 'bg-slate-100 text-slate-300'
                }`}
              >
                +10d
              </button>
              <button
                type="button"
                disabled={!powerups.hint || locked}
                onClick={() => handlePowerup('hint')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-extrabold ${
                  powerups.hint
                    ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                    : 'bg-slate-100 text-slate-300'
                }`}
              >
                <Lightbulb className="h-3 w-3" /> Hint
              </button>
            </div>
          </div>

          <h2 className="text-xl font-black text-slate-800">{currentQ.prompt}</h2>

          {showHint && currentQ.hint && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
              <Lightbulb className="mr-1.5 inline h-3.5 w-3.5" />
              {currentQ.hint}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(currentQ.options || []).map((opt, idx) => {
              if (hiddenOptions.includes(idx)) {
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 opacity-40"
                  />
                );
              }

              let btnCls =
                'border-slate-200 bg-white text-slate-800 hover:border-indigo-500 hover:bg-indigo-50/50';
              if (locked && correctIdx !== null) {
                if (idx === correctIdx) {
                  btnCls = 'border-emerald-500 bg-emerald-500 text-white';
                } else if (idx === selectedIdx) {
                  btnCls = 'animate-shake border-rose-500 bg-rose-500 text-white';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={locked}
                  onClick={() => submitAnswer(idx)}
                  className={`rounded-2xl border-2 p-4 text-left text-sm font-bold transition ${btnCls}`}
                >
                  <span className="mr-2 inline-block h-6 w-6 rounded-lg bg-black/10 text-center text-xs leading-6">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  {opt}
                </button>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
