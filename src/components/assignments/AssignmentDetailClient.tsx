'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Send,
  Trophy,
} from 'lucide-react';
import type {
  Assignment,
  AssignmentAnswer,
  AssignmentQuestionPublic,
  AssignmentSubmission,
  UserRole,
} from '@/types';
import {
  manualGradeAnswerAction,
  submitAssignmentAnswerAction,
} from '@/services/assignment.service';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';

export interface TeacherMonitorRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  highestUnlockedOrder: number;
  completedAll: boolean;
  answersByQuestionId: Record<string, AssignmentAnswer>;
}

interface AssignmentDetailClientProps {
  role: UserRole;
  assignment: Assignment;
  questions: AssignmentQuestionPublic[];
  mySubmission: AssignmentSubmission | null;
  myAnswers: AssignmentAnswer[];
  teacherMonitorRows: TeacherMonitorRow[];
}

export function AssignmentDetailClient({
  role,
  assignment,
  questions,
  mySubmission,
  myAnswers,
  teacherMonitorRows,
}: AssignmentDetailClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isGuru = role === 'guru';

  const answerMap = new Map(myAnswers.map((a) => [a.question_id, a]));
  const maxUnlockedOrder = mySubmission?.highest_unlocked_order || 1;

  const initialIdx = Math.min(
    Math.max(0, maxUnlockedOrder - 1),
    Math.max(0, questions.length - 1)
  );
  const [activeIdx, setActiveIdx] = useState(initialIdx);
  const currentQ = questions[activeIdx];
  const currentAns = currentQ ? answerMap.get(currentQ.id) : undefined;

  const [draftText, setDraftText] = useState(currentAns?.answer_text || '');
  const [gradingStudent, setGradingStudent] = useState<TeacherMonitorRow | null>(null);
  const [manualScores, setManualScores] = useState<Record<string, number>>({});
  const [manualFeedbacks, setManualFeedbacks] = useState<Record<string, string>>({});

  const selectQuestion = (idx: number) => {
    const q = questions[idx];
    if (!q) return;
    if (!isGuru && q.question_order > maxUnlockedOrder) {
      showToast(
        `Selesaikan soal sebelumnya dengan nilai ≥ ${assignment.passing_score} terlebih dahulu!`,
        'warning'
      );
      return;
    }
    setActiveIdx(idx);
    setDraftText(answerMap.get(q.id)?.answer_text || '');
  };

  const handleSubmitAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQ) return;
    if (!draftText.trim()) {
      showToast('Isi atau pilih jawaban terlebih dahulu.', 'warning');
      return;
    }

    startTransition(async () => {
      const res = await submitAssignmentAnswerAction({
        assignmentId: assignment.id,
        questionId: currentQ.id,
        answerText: draftText,
      });
      showToast(res.message, res.passed ? 'success' : 'error');
    });
  };

  const openGradeModal = (row: TeacherMonitorRow) => {
    const sInit: Record<string, number> = {};
    const fInit: Record<string, string> = {};
    questions.forEach((q) => {
      const ans = row.answersByQuestionId[q.id];
      if (ans) {
        sInit[ans.id] = ans.score;
        fInit[ans.id] = ans.feedback || '';
      }
    });
    setManualScores(sInit);
    setManualFeedbacks(fInit);
    setGradingStudent(row);
  };

  const handleSaveManualGrade = (answerId: string) => {
    startTransition(async () => {
      const res = await manualGradeAnswerAction({
        answerId,
        score: manualScores[answerId] ?? 0,
        feedback: manualFeedbacks[answerId] ?? '',
      });
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) setGradingStudent(null);
    });
  };

  // Tampilan Guru: Live Progress Tracker & Penilaian Manual
  if (isGuru) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/assignments"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Tugas
          </Link>
          <Badge variant="amber">Minimal Lulus: {assignment.passing_score}</Badge>
        </div>

        <Card className="p-6">
          <h1 className="text-xl font-black text-slate-800">{assignment.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{assignment.description}</p>

          <div className="mt-6 overflow-x-auto border-t border-slate-100 pt-4">
            <p className="mb-3 text-xs font-extrabold uppercase text-slate-400">
              Live Progress Tracker Siswa (Klik Detail untuk Penilaian Manual)
            </p>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Siswa</th>
                  {questions.map((q) => (
                    <th key={q.id} className="px-2 py-2 text-center">
                      No.{q.question_order}
                    </th>
                  ))}
                  <th className="py-2 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teacherMonitorRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={questions.length + 2}
                      className="py-6 text-center text-slate-400"
                    >
                      Belum ada siswa di kelas ini.
                    </td>
                  </tr>
                ) : (
                  teacherMonitorRows.map((row) => (
                    <tr key={row.studentId}>
                      <td className="py-3 pr-3 font-bold text-slate-800">
                        {row.studentName}
                      </td>
                      {questions.map((q) => {
                        const a = row.answersByQuestionId[q.id];
                        let cell = <span className="text-slate-300">Terkunci</span>;
                        if (a && a.is_passed) {
                          cell = (
                            <span className="rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-700">
                              {a.score}
                            </span>
                          );
                        } else if (a && !a.is_passed) {
                          cell = (
                            <span className="rounded bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                              {a.score}
                            </span>
                          );
                        } else if (q.question_order <= row.highestUnlockedOrder) {
                          cell = (
                            <span className="rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                              Aktif
                            </span>
                          );
                        }
                        return (
                          <td key={q.id} className="px-2 py-3 text-center">
                            {cell}
                          </td>
                        );
                      })}
                      <td className="py-3 pl-3 text-right">
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => openGradeModal(row)}
                        >
                          Lihat &amp; Nilai
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal
          open={!!gradingStudent}
          onClose={() => setGradingStudent(null)}
          title={gradingStudent?.studentName}
          subtitle={`${assignment.title} • Minimal Lulus: ${assignment.passing_score}`}
        >
          {gradingStudent && (
            <div className="max-h-[65vh] space-y-4 overflow-y-auto p-6">
              {questions.map((q) => {
                const ans = gradingStudent.answersByQuestionId[q.id];
                return (
                  <div
                    key={q.id}
                    className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-indigo-700">
                        Soal #{q.question_order} ({q.question_type.toUpperCase()})
                      </span>
                      <Badge
                        variant={
                          !ans ? 'slate' : ans.is_passed ? 'emerald' : 'rose'
                        }
                      >
                        {!ans
                          ? 'Belum Dikerjakan'
                          : `Nilai: ${ans.score} (${ans.is_passed ? 'Lulus' : 'Revisi'})`}
                      </Badge>
                    </div>
                    <p className="text-sm font-bold text-slate-800">{q.prompt}</p>
                    <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
                      <span className="mb-0.5 block text-[11px] font-bold text-slate-400">
                        Jawaban Siswa ({ans?.attempts_count || 0}x percobaan):
                      </span>
                      {ans ? (
                        ans.answer_text
                      ) : (
                        <em className="text-slate-400">Belum ada jawaban</em>
                      )}
                    </div>

                    {ans && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={manualScores[ans.id] ?? ans.score}
                          onChange={(e) =>
                            setManualScores((prev) => ({
                              ...prev,
                              [ans.id]: Number(e.target.value),
                            }))
                          }
                          className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={manualFeedbacks[ans.id] ?? ''}
                          onChange={(e) =>
                            setManualFeedbacks((prev) => ({
                              ...prev,
                              [ans.id]: e.target.value,
                            }))
                          }
                          placeholder="Catatan feedback guru..."
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                        <Button
                          size="xs"
                          loading={isPending}
                          onClick={() => handleSaveManualGrade(ans.id)}
                        >
                          Simpan Nilai
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Modal>
      </div>
    );
  }

  // Tampilan Siswa: Pengerjaan Bertahap
  const isCurrentPassed = !!currentAns?.is_passed;
  const isLast = activeIdx === questions.length - 1;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/assignments"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Tugas
        </Link>
        <Badge variant="amber">Syarat Lanjut: Nilai ≥ {assignment.passing_score}</Badge>
      </div>

      <Card className="space-y-6 p-6 sm:p-8">
        <div>
          <h1 className="text-xl font-black text-slate-800">{assignment.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{assignment.description}</p>
        </div>

        {/* Stepper Nomor Soal */}
        <div className="flex flex-wrap gap-2">
          {questions.map((q, idx) => {
            const ans = answerMap.get(q.id);
            const locked = q.question_order > maxUnlockedOrder;
            let cls = 'bg-slate-100 text-slate-400 cursor-not-allowed';
            if (!locked) {
              if (ans?.is_passed) {
                cls = 'border border-emerald-300 bg-emerald-100 text-emerald-800';
              } else if (ans && !ans.is_passed) {
                cls = 'border border-rose-300 bg-rose-100 text-rose-800';
              } else {
                cls = 'border border-indigo-300 bg-indigo-100 text-indigo-800';
              }
            }
            if (idx === activeIdx) cls += ' ring-2 ring-indigo-600';

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => selectQuestion(idx)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${cls}`}
              >
                {locked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : ans?.is_passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : null}
                Soal {q.question_order}
              </button>
            );
          })}
        </div>

        {currentQ && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase text-indigo-600">
                Pertanyaan {currentQ.question_order} dari {questions.length}
              </span>
              <span className="text-xs font-bold text-amber-600">
                +{assignment.exp_per_question} EXP
              </span>
            </div>

            <p className="text-base font-bold text-slate-800 sm:text-lg">
              {currentQ.prompt}
            </p>

            <form onSubmit={handleSubmitAnswer} className="space-y-4">
              {currentQ.question_type === 'mcq' ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(currentQ.options || []).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDraftText(opt)}
                      className={`rounded-xl border p-3.5 text-left text-sm font-bold transition ${
                        draftText === opt
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-white hover:border-indigo-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : currentQ.question_type === 'short' ? (
                <input
                  type="text"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  required
                  placeholder="Ketik jawaban singkatmu di sini..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
                />
              ) : (
                <textarea
                  rows={4}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  required
                  placeholder="Tulis penjelasan lengkapmu di sini..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
                />
              )}

              {currentAns && (
                <div
                  className={`rounded-xl border p-4 ${
                    currentAns.is_passed
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-sm font-extrabold">
                    <span>
                      {currentAns.is_passed
                        ? 'LULUS SOAL INI!'
                        : `BELUM LULUS (Minimal ${assignment.passing_score})`}
                    </span>
                    <span className="text-lg">Nilai: {currentAns.score}</span>
                  </div>
                  <p className="mt-1 text-xs">{currentAns.feedback}</p>
                  <p className="mt-1 text-[11px] opacity-75">
                    Percobaan ke-{currentAns.attempts_count}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button type="submit" loading={isPending} size="sm">
                  <Send className="h-3.5 w-3.5" />
                  {currentAns && !currentAns.is_passed
                    ? 'Coba Lagi / Revisi Jawaban'
                    : 'Kirim & Periksa Nilai'}
                </Button>

                {!isLast ? (
                  <Button
                    type="button"
                    variant={isCurrentPassed ? 'student' : 'secondary'}
                    size="sm"
                    disabled={!isCurrentPassed}
                    onClick={() => selectQuestion(activeIdx + 1)}
                  >
                    {isCurrentPassed ? (
                      <>
                        Soal Berikutnya <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> Terkunci (Butuh ≥{' '}
                        {assignment.passing_score})
                      </>
                    )}
                  </Button>
                ) : (
                  mySubmission?.completed_all && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-4 py-2 text-xs font-extrabold text-emerald-800">
                      <Trophy className="h-4 w-4" /> Tugas Selesai 100%!
                    </span>
                  )
                )}
              </div>
            </form>
          </div>
        )}
      </Card>
    </div>
  );
}
