'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Crown,
  Gamepad2,
  Play,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import type { ClassRoom, QuizAttempt, QuizGame, UserRole } from '@/types';
import {
  createQuizGameAction,
  deleteQuizGameAction,
} from '@/services/quiz.service';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/ToastProvider';

interface QuizGameRow extends QuizGame {
  questionCount: number;
}

interface DraftQuizQ {
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  hint: string;
}

export function QuizLobbyClient({
  role,
  classes,
  games,
  topAttempts,
}: {
  role: UserRole;
  classes: Pick<ClassRoom, 'id' | 'name'>[];
  games: QuizGameRow[];
  topAttempts: QuizAttempt[];
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isGuru = role === 'guru';

  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState<'Mudah' | 'Menengah' | 'Sulit' | 'Kustom'>('Menengah');
  const [timePerQuestion, setTimePerQuestion] = useState(20);
  const [expReward, setExpReward] = useState(35);

  const [qPrompt, setQPrompt] = useState('');
  const [qOptsRaw, setQOptsRaw] = useState('');
  const [qHint, setQHint] = useState('');
  const [draftQuestions, setDraftQuestions] = useState<DraftQuizQ[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleAddQuestion = () => {
    const opts = qOptsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!qPrompt.trim() || opts.length < 2) {
      showToast(
        'Isi pertanyaan dan minimal 2 opsi dipisah koma (opsi ke-1 = jawaban benar).',
        'warning'
      );
      return;
    }

    const correctText = opts[0];
    const shuffled = [...opts].sort(() => Math.random() - 0.5);
    setDraftQuestions((prev) => [
      ...prev,
      {
        prompt: qPrompt.trim(),
        options: shuffled,
        correctOptionIndex: shuffled.indexOf(correctText),
        hint: qHint.trim() || 'Baca soal dengan teliti.',
      },
    ]);
    setQPrompt('');
    setQOptsRaw('');
    setQHint('');
    showToast(`Soal game #${draftQuestions.length + 1} ditambahkan!`, 'info');
  };

  const handleCreateGame = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftQuestions.length === 0) {
      showToast('Tambahkan minimal 1 soal ke paket Quiz Game.', 'warning');
      return;
    }

    startTransition(async () => {
      const res = await createQuizGameAction({
        classId,
        title,
        category: category || 'Umum',
        difficulty,
        timePerQuestion,
        expReward,
        questions: draftQuestions,
      });
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) {
        setTitle('');
        setCategory('');
        setDraftQuestions([]);
      }
    });
  };

  const handleDelete = () => {
    if (!deleteId) return;
    startTransition(async () => {
      const res = await deleteQuizGameAction(deleteId);
      showToast(res.message, res.success ? 'success' : 'error');
      setDeleteId(null);
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-800">Arena Quiz Game</h1>
        <p className="text-xs text-slate-500">
          Uji ketangkasan belajar dengan timer, 3 nyawa, streak combo, dan power-up!
        </p>
      </div>

      {games.length === 0 ? (
        <EmptyState
          icon={<Gamepad2 className="h-6 w-6" />}
          title="Belum Ada Quiz Game"
          description="Paket Quiz Game yang dibuat oleh guru akan muncul di sini."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {games.map((g) => (
            <div
              key={g.id}
              className={`flex flex-col justify-between rounded-3xl bg-gradient-to-br ${g.gradient} p-6 text-white shadow-md`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between text-xs font-bold text-white/85">
                  <span className="rounded-full bg-black/20 px-2.5 py-0.5">
                    {g.category}
                  </span>
                  <span>+{g.exp_reward} EXP</span>
                </div>
                <h2 className="text-xl font-black">{g.title}</h2>
                <p className="mt-1 text-xs text-white/85">
                  {g.questionCount} Soal • {g.time_per_question} detik/soal • {g.difficulty}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-white/75">
                  {g.classes?.name || 'Kelas'}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-2">
                <Link
                  href={`/quiz/${g.id}`}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white py-2.5 text-sm font-extrabold text-slate-900 shadow transition hover:scale-[1.02]"
                >
                  <Play className="h-4 w-4 fill-slate-900" /> Mulai Bermain
                </Link>
                {isGuru && (
                  <button
                    type="button"
                    onClick={() => setDeleteId(g.id)}
                    className="rounded-xl bg-black/25 p-2.5 text-white hover:bg-black/40"
                    title="Hapus Quiz Game"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Card className="p-6">
        <h3 className="mb-4 flex items-center gap-2 font-extrabold text-slate-800">
          <Crown className="h-5 w-5 text-amber-500" />
          Papan Skor Tertinggi Quiz Game
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-400">
                <th className="py-2">Pemain</th>
                <th className="py-2">Paket Game</th>
                <th className="py-2 text-center">Akurasi</th>
                <th className="py-2 text-center">Rank</th>
                <th className="py-2 text-right">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {topAttempts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Belum ada riwayat skor Quiz Game.
                  </td>
                </tr>
              ) : (
                topAttempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 font-bold text-slate-800">
                      {a.student?.full_name || 'Siswa'}
                    </td>
                    <td className="py-2.5 text-slate-600">{a.game?.title || '-'}</td>
                    <td className="py-2.5 text-center font-semibold">{a.accuracy}%</td>
                    <td className="py-2.5 text-center">
                      <Badge variant="amber">{a.rank || '-'}</Badge>
                    </td>
                    <td className="py-2.5 text-right font-black text-indigo-700">
                      {a.score}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {isGuru && classes.length > 0 && (
        <Card className="space-y-4 p-6">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-800">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            Buat Paket Quiz Game Baru
          </h3>

          <form onSubmit={handleCreateGame} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                required
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Judul Quiz Game"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Kategori (mis: Matematika)"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold"
              >
                <option value="Mudah">Mudah</option>
                <option value="Menengah">Menengah</option>
                <option value="Sulit">Sulit</option>
                <option value="Kustom">Kustom</option>
              </select>
              <input
                type="number"
                value={timePerQuestion}
                onChange={(e) => setTimePerQuestion(Number(e.target.value))}
                min={5}
                max={120}
                placeholder="Detik per soal"
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold"
              />
              <input
                type="number"
                value={expReward}
                onChange={(e) => setExpReward(Number(e.target.value))}
                min={5}
                max={200}
                placeholder="EXP Reward"
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold"
              />
            </div>

            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-extrabold text-slate-600">
                Tambah Soal Game ({draftQuestions.length} soal dalam draf)
              </p>
              <input
                type="text"
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="Tulis pertanyaan game..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={qOptsRaw}
                  onChange={(e) => setQOptsRaw(e.target.value)}
                  placeholder="Opsi dipisah koma (Opsi 1 = Jawaban Benar)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={qHint}
                  onChange={(e) => setQHint(e.target.value)}
                  placeholder="Petunjuk Power-Up Hint..."
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={handleAddQuestion}
              >
                + Tambah Soal ke Draf
              </Button>
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={isPending} size="sm">
                Terbitkan Quiz Game
              </Button>
            </div>
          </form>
        </Card>
      )}

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={isPending}
        title="Hapus Quiz Game?"
        message="Paket Quiz Game dan seluruh riwayat permainan siswa pada paket ini akan dihapus."
        confirmLabel="Ya, Hapus Game"
      />
    </div>
  );
}
