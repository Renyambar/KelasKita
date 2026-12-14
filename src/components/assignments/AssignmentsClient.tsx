'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ListChecks,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import type { Assignment, ClassRoom, QuestionType, UserRole } from '@/types';
import {
  createAssignmentAction,
  deleteAssignmentAction,
} from '@/services/assignment.service';
import { MIN_PASS_SCORE } from '@/lib/constants/gamification';
import { formatDateID } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/ToastProvider';

interface DraftQuestion {
  questionType: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  gradingKeywords: string[];
  hint: string;
}

interface AssignmentRow extends Assignment {
  questionCount: number;
  passedCount: number;
  completedAll: boolean;
}

interface AssignmentsClientProps {
  role: UserRole;
  classes: Pick<ClassRoom, 'id' | 'name'>[];
  assignments: AssignmentRow[];
}

export function AssignmentsClient({
  role,
  classes,
  assignments,
}: AssignmentsClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isGuru = role === 'guru';

  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [expPerQuestion, setExpPerQuestion] = useState(20);
  const [completionBonusExp, setCompletionBonusExp] = useState(30);

  const [draftType, setDraftType] = useState<QuestionType>('mcq');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [draftKey, setDraftKey] = useState('');
  const [draftHint, setDraftHint] = useState('');
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([]);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleAddDraftQuestion = () => {
    if (!draftPrompt.trim() || !draftKey.trim()) {
      showToast('Pertanyaan dan kunci jawaban wajib diisi.', 'warning');
      return;
    }

    if (draftType === 'mcq') {
      const opts = draftKey
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (opts.length < 2) {
        showToast(
          'Untuk Pilihan Ganda, pisahkan minimal 2 opsi dengan koma (opsi pertama adalah jawaban benar).',
          'warning'
        );
        return;
      }
      const correctAnswer = opts[0];
      const shuffled = [...opts].sort(() => Math.random() - 0.5);
      setDraftQuestions((prev) => [
        ...prev,
        {
          questionType: 'mcq',
          prompt: draftPrompt.trim(),
          options: shuffled,
          correctAnswer,
          gradingKeywords: [],
          hint: draftHint.trim(),
        },
      ]);
    } else {
      const keywords = draftKey
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      setDraftQuestions((prev) => [
        ...prev,
        {
          questionType: draftType,
          prompt: draftPrompt.trim(),
          options: [],
          correctAnswer: keywords[0] || '',
          gradingKeywords: keywords,
          hint: draftHint.trim(),
        },
      ]);
    }

    setDraftPrompt('');
    setDraftKey('');
    setDraftHint('');
    showToast(`Soal #${draftQuestions.length + 1} ditambahkan ke draf.`, 'info');
  };

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftQuestions.length === 0) {
      showToast('Tambahkan minimal 1 soal ke draf terlebih dahulu.', 'warning');
      return;
    }

    startTransition(async () => {
      const res = await createAssignmentAction({
        classId,
        title,
        description,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        passingScore: MIN_PASS_SCORE,
        expPerQuestion,
        completionBonusExp,
        questions: draftQuestions,
      });
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) {
        setTitle('');
        setDescription('');
        setDueDate('');
        setDraftQuestions([]);
      }
    });
  };

  const handleDelete = () => {
    if (!deleteId) return;
    startTransition(async () => {
      const res = await deleteAssignmentAction(deleteId);
      showToast(res.message, res.success ? 'success' : 'error');
      setDeleteId(null);
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-800">
          {isGuru ? 'Tugas Bertahap & Penilaian' : 'Tugas Bertahap'}
        </h1>
        <p className="text-xs text-slate-500">
          Setiap soal memiliki standar kelulusan minimal {MIN_PASS_SCORE} untuk membuka
          soal berikutnya.
        </p>
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-6 w-6" />}
          title="Belum Ada Tugas Bertahap"
          description="Tugas yang diterbitkan guru untuk kelas Anda akan tampil di sini."
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((asg) => (
            <Card
              key={asg.id}
              className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="indigo">{asg.classes?.name || 'Kelas'}</Badge>
                  <Badge variant="amber">Min. Nilai {asg.passing_score}</Badge>
                  <Badge variant="slate">{asg.questionCount} Soal</Badge>
                  {asg.due_date && (
                    <span className="text-[11px] font-semibold text-slate-500">
                      Deadline: {formatDateID(asg.due_date)}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-black text-slate-800">{asg.title}</h2>
                <p className="text-xs text-slate-500">{asg.description}</p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                {!isGuru && (
                  <span className="text-xs font-extrabold text-slate-600">
                    {asg.passedCount}/{asg.questionCount} Lulus
                  </span>
                )}
                <Link
                  href={`/assignments/${asg.id}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow ${
                    isGuru
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {isGuru
                    ? 'Pantau & Nilai Siswa'
                    : asg.completedAll
                    ? 'Lihat Hasil'
                    : asg.passedCount > 0
                    ? 'Lanjutkan'
                    : 'Kerjakan'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                {isGuru && (
                  <button
                    type="button"
                    onClick={() => setDeleteId(asg.id)}
                    className="rounded-xl bg-rose-50 p-2.5 text-rose-600 hover:bg-rose-100"
                    title="Hapus Tugas"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {isGuru && classes.length > 0 && (
        <Card className="space-y-4 p-6">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-800">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            Buat Tugas Bertahap Baru
          </h3>

          <form onSubmit={handleCreateAssignment} className="space-y-4">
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
                placeholder="Judul Tugas Bertahap"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm sm:col-span-2"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Deskripsi singkat tugas..."
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={expPerQuestion}
                  onChange={(e) => setExpPerQuestion(Number(e.target.value))}
                  min={5}
                  max={100}
                  title="EXP per soal"
                  placeholder="EXP/Soal"
                  className="w-1/2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
                <input
                  type="number"
                  value={completionBonusExp}
                  onChange={(e) => setCompletionBonusExp(Number(e.target.value))}
                  min={0}
                  max={200}
                  title="Bonus EXP selesai semua"
                  placeholder="Bonus EXP"
                  className="w-1/2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase text-slate-600">
                  Builder Soal ({draftQuestions.length} Soal dalam Draf)
                </p>
              </div>

              {draftQuestions.length > 0 && (
                <div className="space-y-1.5">
                  {draftQuestions.map((dq, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-slate-700">
                        #{idx + 1} [{dq.questionType.toUpperCase()}] {dq.prompt}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftQuestions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value as QuestionType)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                >
                  <option value="mcq">Pilihan Ganda</option>
                  <option value="short">Isian Singkat</option>
                  <option value="essay">Esai (Kata Kunci)</option>
                </select>
                <input
                  type="text"
                  value={draftPrompt}
                  onChange={(e) => setDraftPrompt(e.target.value)}
                  placeholder="Tulis pertanyaan soal..."
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-2"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={draftKey}
                  onChange={(e) => setDraftKey(e.target.value)}
                  placeholder={
                    draftType === 'mcq'
                      ? 'Opsi dipisah koma (Opsi ke-1 = jawaban benar)'
                      : 'Kata kunci jawaban dipisah koma'
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={draftHint}
                  onChange={(e) => setDraftHint(e.target.value)}
                  placeholder="Petunjuk jika siswa belum lulus (opsional)"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>

              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={handleAddDraftQuestion}
              >
                + Tambah Soal ke Draf
              </Button>
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={isPending} size="sm">
                Publikasikan Tugas Bertahap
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
        title="Hapus Tugas Bertahap?"
        message="Seluruh soal dan riwayat pengumpulan siswa pada tugas ini akan dihapus permanen."
        confirmLabel="Ya, Hapus Tugas"
      />
    </div>
  );
}
