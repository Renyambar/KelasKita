'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Crown,
  Edit3,
  Gamepad2,
  ListChecks,
  Play,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import type {
  Assignment,
  ClassRoom,
  QuestionType,
  QuizAttempt,
  QuizGame,
  UserRole,
} from '@/types';
import {
  createAssignmentAction,
  deleteAssignmentAction,
  getPracticeQuizForEditAction,
  updateAssignmentAction,
} from '@/services/assignment.service';
import {
  createQuizGameAction,
  deleteQuizGameAction,
  getQuizGameForEditAction,
  updateQuizGameAction,
} from '@/services/quiz.service';
import { MIN_PASS_SCORE } from '@/lib/constants/gamification';
import { formatDateID } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/ToastProvider';

interface QuizGameRow extends QuizGame {
  questionCount: number;
}

export interface PracticeQuizRow extends Assignment {
  questionCount: number;
  passedCount: number;
  completedAll: boolean;
}

interface DraftQuizQ {
  id?: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  hint: string;
}

interface DraftPracticeQ {
  id?: string;
  questionType: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  gradingKeywords: string[];
  hint: string;
}

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function GameQuestionBuilder({
  questions,
  onChange,
}: {
  questions: DraftQuizQ[];
  onChange: (next: DraftQuizQ[]) => void;
}) {
  const { showToast } = useToast();
  const [prompt, setPrompt] = useState('');
  const [optsRaw, setOptsRaw] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [hint, setHint] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const parsedOpts = useMemo(() => parseCommaList(optsRaw), [optsRaw]);
  const clampedCorrectIdx =
    parsedOpts.length > 0 ? Math.min(correctIdx, parsedOpts.length - 1) : 0;

  const resetInputs = () => {
    setPrompt('');
    setOptsRaw('');
    setCorrectIdx(0);
    setHint('');
    setEditingIdx(null);
    setEditingId(undefined);
  };

  const handleSaveQuestion = () => {
    if (!prompt.trim() || parsedOpts.length < 2) {
      showToast('Isi pertanyaan dan minimal 2 opsi jawaban (pisahkan dengan koma).', 'warning');
      return;
    }

    const item: DraftQuizQ = {
      id: editingId,
      prompt: prompt.trim(),
      options: parsedOpts,
      correctOptionIndex: clampedCorrectIdx,
      hint: hint.trim() || 'Baca soal dengan teliti.',
    };

    if (editingIdx !== null) {
      const next = [...questions];
      next[editingIdx] = item;
      onChange(next);
      showToast(`Soal #${editingIdx + 1} diperbarui!`, 'success');
    } else {
      onChange([...questions, item]);
      showToast(`Soal #${questions.length + 1} ditambahkan ke draf!`, 'info');
    }
    resetInputs();
  };

  const handleStartEdit = (idx: number) => {
    const q = questions[idx];
    if (!q) return;
    setEditingIdx(idx);
    setEditingId(q.id);
    setPrompt(q.prompt);
    setOptsRaw(q.options.join(', '));
    setCorrectIdx(q.correctOptionIndex);
    setHint(q.hint || '');
  };

  const handleRemove = (idx: number) => {
    onChange(questions.filter((_, i) => i !== idx));
    if (editingIdx === idx) resetInputs();
    else if (editingIdx !== null && editingIdx > idx) setEditingIdx(editingIdx - 1);
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-extrabold text-slate-700">
          Daftar Draft Soal Game ({questions.length} soal)
        </p>
        {editingIdx !== null && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
            Mengedit Soal #{editingIdx + 1}
          </span>
        )}
      </div>

      {questions.length > 0 && (
        <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
          {questions.map((dq, idx) => (
            <div
              key={dq.id || idx}
              className={`rounded-xl border bg-white p-3 text-xs ${
                editingIdx === idx ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="font-extrabold text-slate-800">
                    #{idx + 1}. {dq.prompt}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Opsi: {dq.options.join(' | ')}
                  </p>
                  <p className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    <Check className="h-3 w-3" /> Kunci:{' '}
                    {dq.options[dq.correctOptionIndex] || '-'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(idx)}
                    className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2 border-t border-slate-200 pt-2.5">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Tulis pertanyaan game..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Opsi Jawaban (pisahkan koma)
            </label>
            <input
              type="text"
              value={optsRaw}
              onChange={(e) => setOptsRaw(e.target.value)}
              placeholder="Contoh: 7, 8, 9, 10"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-emerald-700">
              Kunci Jawaban
            </label>
            <select
              value={clampedCorrectIdx}
              onChange={(e) => setCorrectIdx(Number(e.target.value))}
              disabled={parsedOpts.length === 0}
              className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 outline-none focus:border-emerald-500 disabled:bg-slate-100 disabled:text-slate-400"
            >
              {parsedOpts.length === 0 ? (
                <option value={0}>Isi opsi jawaban terlebih dahulu...</option>
              ) : (
                parsedOpts.map((opt, idx) => (
                  <option key={`${opt}-${idx}`} value={idx}>
                    {String.fromCharCode(65 + idx)}. {opt}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <input
          type="text"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="Petunjuk Power-Up Hint (opsional)..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="xs" onClick={handleSaveQuestion}>
            {editingIdx !== null ? 'Simpan Perubahan Soal' : '+ Tambah Soal ke Draf'}
          </Button>
          {editingIdx !== null && (
            <button
              type="button"
              onClick={resetInputs}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Batal Edit
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PracticeQuestionBuilder({
  questions,
  onChange,
}: {
  questions: DraftPracticeQ[];
  onChange: (next: DraftPracticeQ[]) => void;
}) {
  const { showToast } = useToast();
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [prompt, setPrompt] = useState('');
  const [optsRaw, setOptsRaw] = useState('');
  const [mcqCorrectIdx, setMcqCorrectIdx] = useState(0);
  const [keywordsRaw, setKeywordsRaw] = useState('');
  const [hint, setHint] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const parsedMcqOpts = useMemo(() => parseCommaList(optsRaw), [optsRaw]);
  const clampedMcqIdx =
    parsedMcqOpts.length > 0 ? Math.min(mcqCorrectIdx, parsedMcqOpts.length - 1) : 0;

  const resetInputs = () => {
    setQType('mcq');
    setPrompt('');
    setOptsRaw('');
    setMcqCorrectIdx(0);
    setKeywordsRaw('');
    setHint('');
    setEditingIdx(null);
    setEditingId(undefined);
  };

  const handleSaveQuestion = () => {
    if (!prompt.trim()) {
      showToast('Pertanyaan wajib diisi.', 'warning');
      return;
    }

    let item: DraftPracticeQ;
    if (qType === 'mcq') {
      if (parsedMcqOpts.length < 2) {
        showToast('Untuk Pilihan Ganda, masukkan minimal 2 opsi dipisah koma.', 'warning');
        return;
      }
      item = {
        id: editingId,
        questionType: 'mcq',
        prompt: prompt.trim(),
        options: parsedMcqOpts,
        correctAnswer: parsedMcqOpts[clampedMcqIdx],
        gradingKeywords: [],
        hint: hint.trim(),
      };
    } else {
      const keywords = parseCommaList(keywordsRaw);
      if (keywords.length === 0) {
        showToast('Masukkan minimal 1 kata kunci jawaban.', 'warning');
        return;
      }
      item = {
        id: editingId,
        questionType: qType,
        prompt: prompt.trim(),
        options: [],
        correctAnswer: keywords[0],
        gradingKeywords: keywords,
        hint: hint.trim(),
      };
    }

    if (editingIdx !== null) {
      const next = [...questions];
      next[editingIdx] = item;
      onChange(next);
      showToast(`Soal #${editingIdx + 1} diperbarui!`, 'success');
    } else {
      onChange([...questions, item]);
      showToast(`Soal #${questions.length + 1} ditambahkan ke draf!`, 'info');
    }
    resetInputs();
  };

  const handleStartEdit = (idx: number) => {
    const q = questions[idx];
    if (!q) return;
    setEditingIdx(idx);
    setEditingId(q.id);
    setQType(q.questionType);
    setPrompt(q.prompt);
    if (q.questionType === 'mcq') {
      setOptsRaw(q.options.join(', '));
      const foundIdx = q.options.indexOf(q.correctAnswer);
      setMcqCorrectIdx(foundIdx >= 0 ? foundIdx : 0);
      setKeywordsRaw('');
    } else {
      setOptsRaw('');
      setKeywordsRaw(
        (q.gradingKeywords.length > 0 ? q.gradingKeywords : [q.correctAnswer])
          .filter(Boolean)
          .join(', ')
      );
    }
    setHint(q.hint || '');
  };

  const handleRemove = (idx: number) => {
    onChange(questions.filter((_, i) => i !== idx));
    if (editingIdx === idx) resetInputs();
    else if (editingIdx !== null && editingIdx > idx) setEditingIdx(editingIdx - 1);
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-extrabold text-slate-700">
          Daftar Draft Soal ({questions.length} soal)
        </p>
        {editingIdx !== null && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
            Mengedit Soal #{editingIdx + 1}
          </span>
        )}
      </div>

      {questions.length > 0 && (
        <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
          {questions.map((dq, idx) => (
            <div
              key={dq.id || idx}
              className={`rounded-xl border bg-white p-3 text-xs ${
                editingIdx === idx ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="font-extrabold text-slate-800">
                    #{idx + 1} [{dq.questionType.toUpperCase()}] {dq.prompt}
                  </p>
                  {dq.questionType === 'mcq' && (
                    <p className="text-[11px] text-slate-500">
                      Opsi: {dq.options.join(' | ')}
                    </p>
                  )}
                  <p className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    <Check className="h-3 w-3" /> Kunci:{' '}
                    {dq.questionType === 'mcq'
                      ? dq.correctAnswer
                      : dq.gradingKeywords.join(', ') || dq.correctAnswer}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(idx)}
                    className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2 border-t border-slate-200 pt-2.5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            value={qType}
            onChange={(e) => setQType(e.target.value as QuestionType)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold"
          >
            <option value="mcq">Pilihan Ganda</option>
            <option value="short">Isian Singkat</option>
            <option value="essay">Esai (Kata Kunci)</option>
          </select>
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Tulis pertanyaan..."
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
        </div>

        {qType === 'mcq' ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Opsi Jawaban (pisahkan koma)
              </label>
              <input
                type="text"
                value={optsRaw}
                onChange={(e) => setOptsRaw(e.target.value)}
                placeholder="Contoh: 3, 5, 7, 9"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-emerald-700">
                Kunci Jawaban
              </label>
              <select
                value={clampedMcqIdx}
                onChange={(e) => setMcqCorrectIdx(Number(e.target.value))}
                disabled={parsedMcqOpts.length === 0}
                className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 disabled:bg-slate-100 disabled:text-slate-400"
              >
                {parsedMcqOpts.length === 0 ? (
                  <option value={0}>Isi opsi terlebih dahulu...</option>
                ) : (
                  parsedMcqOpts.map((opt, idx) => (
                    <option key={`${opt}-${idx}`} value={idx}>
                      {String.fromCharCode(65 + idx)}. {opt}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-[11px] font-bold text-emerald-700">
              Kunci / Kata Kunci Jawaban (pisahkan koma)
            </label>
            <input
              type="text"
              value={keywordsRaw}
              onChange={(e) => setKeywordsRaw(e.target.value)}
              placeholder="Contoh: fotosintesis, klorofil, cahaya"
              className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs"
            />
          </div>
        )}

        <input
          type="text"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="Petunjuk jika siswa belum lulus (opsional)"
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="xs" onClick={handleSaveQuestion}>
            {editingIdx !== null ? 'Simpan Perubahan Soal' : '+ Tambah Soal ke Draf'}
          </Button>
          {editingIdx !== null && (
            <button
              type="button"
              onClick={resetInputs}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Batal Edit
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function QuizLobbyClient({
  role,
  classes,
  games,
  practiceQuizzes,
  topAttempts,
}: {
  role: UserRole;
  classes: Pick<ClassRoom, 'id' | 'name'>[];
  games: QuizGameRow[];
  practiceQuizzes: PracticeQuizRow[];
  topAttempts: QuizAttempt[];
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isGuru = role === 'guru';

  // Form Buat Arena Quiz Game
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState<'Mudah' | 'Menengah' | 'Sulit' | 'Kustom'>('Menengah');
  const [timePerQuestion, setTimePerQuestion] = useState(20);
  const [expReward, setExpReward] = useState(35);
  const [draftQuestions, setDraftQuestions] = useState<DraftQuizQ[]>([]);

  // Form Buat Quiz Bertahap
  const [pClassId, setPClassId] = useState(classes[0]?.id || '');
  const [pTitle, setPTitle] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pDueDate, setPDueDate] = useState('');
  const [pExpPerQuestion, setPExpPerQuestion] = useState(20);
  const [pBonusExp, setPBonusExp] = useState(30);
  const [pDraftQuestions, setPDraftQuestions] = useState<DraftPracticeQ[]>([]);

  // Modal Edit Arena Quiz Game yang sudah dipublikasikan
  const [editGame, setEditGame] = useState<{
    id: string;
    title: string;
    category: string;
    difficulty: 'Mudah' | 'Menengah' | 'Sulit' | 'Kustom';
    timePerQuestion: number;
    expReward: number;
    questions: DraftQuizQ[];
  } | null>(null);

  // Modal Edit Quiz Bertahap yang sudah dipublikasikan
  const [editPractice, setEditPractice] = useState<{
    id: string;
    title: string;
    description: string;
    dueDate: string;
    expPerQuestion: number;
    completionBonusExp: number;
    questions: DraftPracticeQ[];
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    kind: 'game' | 'practice';
  } | null>(null);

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

  const handleCreatePractice = (e: React.FormEvent) => {
    e.preventDefault();
    if (pDraftQuestions.length === 0) {
      showToast('Tambahkan minimal 1 soal ke draf Quiz terlebih dahulu.', 'warning');
      return;
    }

    startTransition(async () => {
      const res = await createAssignmentAction({
        classId: pClassId,
        title: pTitle,
        description: pDescription,
        dueDate: pDueDate ? new Date(pDueDate).toISOString() : null,
        passingScore: MIN_PASS_SCORE,
        expPerQuestion: pExpPerQuestion,
        completionBonusExp: pBonusExp,
        questions: pDraftQuestions,
      });
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) {
        setPTitle('');
        setPDescription('');
        setPDueDate('');
        setPDraftQuestions([]);
      }
    });
  };

  const openEditGameModal = (gameId: string) => {
    startTransition(async () => {
      const res = await getQuizGameForEditAction(gameId);
      if (!res.success || !res.game) {
        showToast(res.message || 'Gagal memuat data Quiz Game.', 'error');
        return;
      }
      setEditGame({
        id: res.game.id,
        title: res.game.title,
        category: res.game.category || 'Umum',
        difficulty: res.game.difficulty || 'Menengah',
        timePerQuestion: res.game.time_per_question || 20,
        expReward: res.game.exp_reward ?? 35,
        questions: (res.questions || []).map((q: any) => ({
          id: q.id,
          prompt: q.prompt,
          options: q.options || [],
          correctOptionIndex: q.correct_option_index ?? 0,
          hint: q.hint || '',
        })),
      });
    });
  };

  const handleSaveEditGame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGame) return;
    if (editGame.questions.length === 0) {
      showToast('Minimal 1 soal wajib ada.', 'warning');
      return;
    }

    startTransition(async () => {
      const res = await updateQuizGameAction(editGame);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) setEditGame(null);
    });
  };

  const openEditPracticeModal = (assignmentId: string) => {
    startTransition(async () => {
      const res = await getPracticeQuizForEditAction(assignmentId);
      if (!res.success || !res.assignment) {
        showToast(res.message || 'Gagal memuat data Quiz.', 'error');
        return;
      }
      setEditPractice({
        id: res.assignment.id,
        title: res.assignment.title,
        description: res.assignment.description || '',
        dueDate: toDateTimeLocal(res.assignment.due_date),
        expPerQuestion: res.assignment.exp_per_question ?? 20,
        completionBonusExp: res.assignment.completion_bonus_exp ?? 30,
        questions: (res.questions || []).map((q: any) => ({
          id: q.id,
          questionType: q.question_type,
          prompt: q.prompt,
          options: q.options || [],
          correctAnswer: q.correct_answer || '',
          gradingKeywords: q.grading_keywords || [],
          hint: q.hint || '',
        })),
      });
    });
  };

  const handleSaveEditPractice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPractice) return;
    if (editPractice.questions.length === 0) {
      showToast('Minimal 1 soal wajib ada.', 'warning');
      return;
    }

    startTransition(async () => {
      const res = await updateAssignmentAction({
        id: editPractice.id,
        title: editPractice.title,
        description: editPractice.description,
        dueDate: editPractice.dueDate ? new Date(editPractice.dueDate).toISOString() : null,
        expPerQuestion: editPractice.expPerQuestion,
        completionBonusExp: editPractice.completionBonusExp,
        questions: editPractice.questions,
      });
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) setEditPractice(null);
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res =
        deleteTarget.kind === 'game'
          ? await deleteQuizGameAction(deleteTarget.id)
          : await deleteAssignmentAction(deleteTarget.id);
      showToast(res.message, res.success ? 'success' : 'error');
      setDeleteTarget(null);
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-800">Quiz &amp; Arena Game</h1>
        <p className="text-xs text-slate-500">
          Mainkan Arena Quiz Game ber-timer atau kerjakan Quiz Bertahap (PG, Isian, Esai)
          dengan syarat kelulusan nilai ≥ {MIN_PASS_SCORE}.
        </p>
      </div>

      {/* Bagian 1: Quiz Bertahap */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ListChecks className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-black text-slate-800">
            Quiz Bertahap (Minimal Nilai {MIN_PASS_SCORE})
          </h2>
        </div>

        {practiceQuizzes.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-6 w-6" />}
            title="Belum Ada Quiz Bertahap"
            description="Quiz latihan (PG, Isian Singkat, Esai) yang dibuat guru akan muncul di sini."
          />
        ) : (
          <div className="space-y-3">
            {practiceQuizzes.map((qz) => (
              <Card
                key={qz.id}
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="indigo">{qz.classes?.name || 'Kelas'}</Badge>
                    <Badge variant="amber">Min. Nilai {qz.passing_score}</Badge>
                    <Badge variant="slate">{qz.questionCount} Soal</Badge>
                    {qz.due_date && (
                      <span className="text-[11px] font-semibold text-slate-500">
                        Deadline: {formatDateID(qz.due_date)}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-black text-slate-800">{qz.title}</h3>
                  <p className="text-xs text-slate-500">{qz.description}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!isGuru && (
                    <span className="text-xs font-extrabold text-slate-600">
                      {qz.passedCount}/{qz.questionCount} Lulus
                    </span>
                  )}
                  <Link
                    href={`/quiz/practice/${qz.id}`}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow ${
                      isGuru
                        ? 'bg-indigo-600 hover:bg-indigo-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {isGuru
                      ? 'Pantau & Nilai Siswa'
                      : qz.completedAll
                      ? 'Lihat Hasil'
                      : qz.passedCount > 0
                      ? 'Lanjutkan'
                      : 'Kerjakan Quiz'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {isGuru && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditPracticeModal(qz.id)}
                        className="rounded-xl bg-slate-100 p-2 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                        title="Edit Quiz Bertahap"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id: qz.id, kind: 'practice' })}
                        className="rounded-xl bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                        title="Hapus Quiz"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Bagian 2: Arena Quiz Game */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Gamepad2 className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-black text-slate-800">Arena Quiz Game</h2>
        </div>

        {games.length === 0 ? (
          <EmptyState
            icon={<Gamepad2 className="h-6 w-6" />}
            title="Belum Ada Arena Quiz Game"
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
                  <h3 className="text-xl font-black">{g.title}</h3>
                  <p className="mt-1 text-xs text-white/85">
                    {g.questionCount} Soal • {g.time_per_question} detik/soal •{' '}
                    {g.difficulty}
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
                    <>
                      <button
                        type="button"
                        onClick={() => openEditGameModal(g.id)}
                        className="rounded-xl bg-black/25 p-2.5 text-white hover:bg-black/40"
                        title="Edit Quiz Game"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id: g.id, kind: 'game' })}
                        className="rounded-xl bg-black/25 p-2.5 text-white hover:bg-black/40"
                        title="Hapus Quiz Game"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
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
      </section>

      {/* Form Pembuatan Quiz untuk Guru */}
      {isGuru && classes.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-6">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-800">
              <PlusCircle className="h-5 w-5 text-indigo-600" />
              Buat Quiz Bertahap (PG / Isian / Esai)
            </h3>

            <form onSubmit={handleCreatePractice} className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={pClassId}
                  onChange={(e) => setPClassId(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  required
                  placeholder="Judul Quiz Bertahap"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  placeholder="Deskripsi singkat..."
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
                />
                <input
                  type="datetime-local"
                  value={pDueDate}
                  onChange={(e) => setPDueDate(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={pExpPerQuestion}
                  onChange={(e) => setPExpPerQuestion(Number(e.target.value))}
                  min={5}
                  max={100}
                  title="EXP per soal"
                  placeholder="EXP/Soal"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
                <input
                  type="number"
                  value={pBonusExp}
                  onChange={(e) => setPBonusExp(Number(e.target.value))}
                  min={0}
                  max={200}
                  title="Bonus EXP"
                  placeholder="Bonus EXP"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>

              <PracticeQuestionBuilder
                questions={pDraftQuestions}
                onChange={setPDraftQuestions}
              />

              <div className="flex justify-end">
                <Button type="submit" loading={isPending} size="sm">
                  Terbitkan Quiz Bertahap
                </Button>
              </div>
            </form>
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-800">
              <PlusCircle className="h-5 w-5 text-indigo-600" />
              Buat Paket Arena Quiz Game
            </h3>

            <form onSubmit={handleCreateGame} className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  required
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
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
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Kategori (mis: Seni)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as any)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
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
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
                <input
                  type="number"
                  value={expReward}
                  onChange={(e) => setExpReward(Number(e.target.value))}
                  min={5}
                  max={200}
                  placeholder="EXP Reward"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>

              <GameQuestionBuilder
                questions={draftQuestions}
                onChange={setDraftQuestions}
              />

              <div className="flex justify-end">
                <Button type="submit" loading={isPending} size="sm">
                  Terbitkan Quiz Game
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Modal Edit Arena Quiz Game */}
      <Modal
        open={!!editGame}
        onClose={() => setEditGame(null)}
        title="Edit Arena Quiz Game"
        subtitle="Perbarui informasi paket game, kunci jawaban, dan daftar soal."
        maxWidthClass="max-w-2xl"
      >
        {editGame && (
          <form onSubmit={handleSaveEditGame} className="max-h-[75vh] space-y-4 overflow-y-auto p-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Judul Quiz Game
                </label>
                <input
                  type="text"
                  required
                  value={editGame.title}
                  onChange={(e) =>
                    setEditGame((prev) => prev && { ...prev, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Kategori
                </label>
                <input
                  type="text"
                  value={editGame.category}
                  onChange={(e) =>
                    setEditGame((prev) => prev && { ...prev, category: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Tingkat Kesulitan
                </label>
                <select
                  value={editGame.difficulty}
                  onChange={(e) =>
                    setEditGame((prev) =>
                      prev ? { ...prev, difficulty: e.target.value as any } : prev
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                >
                  <option value="Mudah">Mudah</option>
                  <option value="Menengah">Menengah</option>
                  <option value="Sulit">Sulit</option>
                  <option value="Kustom">Kustom</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Detik / Soal
                </label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={editGame.timePerQuestion}
                  onChange={(e) =>
                    setEditGame((prev) =>
                      prev ? { ...prev, timePerQuestion: Number(e.target.value) } : prev
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Reward EXP
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={editGame.expReward}
                  onChange={(e) =>
                    setEditGame((prev) =>
                      prev ? { ...prev, expReward: Number(e.target.value) } : prev
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <GameQuestionBuilder
              questions={editGame.questions}
              onChange={(questions) =>
                setEditGame((prev) => (prev ? { ...prev, questions } : prev))
              }
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditGame(null)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" loading={isPending}>
                Simpan Perubahan Quiz Game
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Edit Quiz Bertahap */}
      <Modal
        open={!!editPractice}
        onClose={() => setEditPractice(null)}
        title="Edit Quiz Bertahap"
        subtitle="Perbarui informasi quiz, kunci jawaban, dan daftar soal."
        maxWidthClass="max-w-2xl"
      >
        {editPractice && (
          <form onSubmit={handleSaveEditPractice} className="max-h-[75vh] space-y-4 overflow-y-auto p-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Judul Quiz
                </label>
                <input
                  type="text"
                  required
                  value={editPractice.title}
                  onChange={(e) =>
                    setEditPractice((prev) => prev && { ...prev, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Deadline (Opsional)
                </label>
                <input
                  type="datetime-local"
                  value={editPractice.dueDate}
                  onChange={(e) =>
                    setEditPractice((prev) => prev && { ...prev, dueDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Deskripsi
              </label>
              <input
                type="text"
                value={editPractice.description}
                onChange={(e) =>
                  setEditPractice((prev) =>
                    prev ? { ...prev, description: e.target.value } : prev
                  )
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  EXP / Soal
                </label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={editPractice.expPerQuestion}
                  onChange={(e) =>
                    setEditPractice((prev) =>
                      prev ? { ...prev, expPerQuestion: Number(e.target.value) } : prev
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Bonus EXP
                </label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={editPractice.completionBonusExp}
                  onChange={(e) =>
                    setEditPractice((prev) =>
                      prev
                        ? { ...prev, completionBonusExp: Number(e.target.value) }
                        : prev
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <PracticeQuestionBuilder
              questions={editPractice.questions}
              onChange={(questions) =>
                setEditPractice((prev) => (prev ? { ...prev, questions } : prev))
              }
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditPractice(null)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" loading={isPending}>
                Simpan Perubahan Quiz
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={isPending}
        title="Hapus Paket Quiz?"
        message="Paket quiz beserta seluruh soal dan riwayat pengerjaan siswa akan dihapus permanen."
        confirmLabel="Ya, Hapus Quiz"
      />
    </div>
  );
}
