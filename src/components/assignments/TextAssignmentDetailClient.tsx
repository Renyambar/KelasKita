'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Link2,
  MessageSquare,
  Send,
  Video,
} from 'lucide-react';
import type {
  Assignment,
  AssignmentComment,
  AssignmentSubmission,
  UserRole,
} from '@/types';
import {
  addAssignmentCommentAction,
  gradeTextSubmissionAction,
  submitVideoAssignmentAction,
} from '@/services/assignment.service';
import { formatDateID, parseYouTubeId } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';

export interface TeacherVideoSubmissionRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  submission: AssignmentSubmission | null;
  comments: AssignmentComment[];
}

interface TextAssignmentDetailClientProps {
  role: UserRole;
  assignment: Assignment;
  mySubmission: AssignmentSubmission | null;
  myComments: AssignmentComment[];
  teacherRows: TeacherVideoSubmissionRow[];
}

function VideoPreview({ url }: { url: string }) {
  const ytId = parseYouTubeId(url);
  if (ytId) {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black">
        <div className="aspect-video w-full">
          <iframe
            className="h-full w-full"
            src={`https://www.youtube.com/embed/${ytId}?rel=0`}
            title="Video Pengumpulan Tugas"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100"
    >
      <span className="flex items-center gap-2 truncate">
        <Video className="h-4 w-4 shrink-0 text-indigo-600" />
        <span className="truncate">{url}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-white">
        Buka Video <ExternalLink className="h-3 w-3" />
      </span>
    </a>
  );
}

function SubmissionComments({
  submissionId,
  comments,
}: {
  submissionId: string;
  comments: AssignmentComment[];
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await addAssignmentCommentAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) form.reset();
    });
  };

  return (
    <div className="space-y-3 border-t border-slate-100 pt-4">
      <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-slate-600">
        <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />
        Kolom Komentar ({comments.length})
      </h4>

      {comments.length === 0 ? (
        <p className="text-xs text-slate-400">
          Belum ada komentar. Guru dan siswa dapat berdiskusi di sini.
        </p>
      ) : (
        <div className="max-h-60 space-y-2 overflow-y-auto">
          {comments.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span
                  className={`font-extrabold ${
                    c.author?.role === 'guru' ? 'text-indigo-700' : 'text-emerald-700'
                  }`}
                >
                  {c.author?.full_name || 'Pengguna'} (
                  {c.author?.role === 'guru' ? 'Guru' : 'Siswa'})
                </span>
                <span className="text-[11px] text-slate-400">
                  {formatDateID(c.created_at)}
                </span>
              </div>
              <p className="whitespace-pre-line text-slate-700">{c.content}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input type="hidden" name="submissionId" value={submissionId} />
        <input
          type="text"
          name="content"
          required
          placeholder="Tulis komentar atau masukan..."
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:border-indigo-500"
        />
        <Button type="submit" size="xs" loading={isPending}>
          <Send className="h-3 w-3" /> Kirim
        </Button>
      </form>
    </div>
  );
}

export function TextAssignmentDetailClient({
  role,
  assignment,
  mySubmission,
  myComments,
  teacherRows,
}: TextAssignmentDetailClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isGuru = role === 'guru';

  const [scores, setScores] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    teacherRows.forEach((r) => {
      if (r.submission) {
        init[r.submission.id] = r.submission.score ?? 85;
      }
    });
    return init;
  });

  const [feedbacks, setFeedbacks] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    teacherRows.forEach((r) => {
      if (r.submission) {
        init[r.submission.id] = r.submission.feedback || '';
      }
    });
    return init;
  });

  const handleStudentSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await submitVideoAssignmentAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
    });
  };

  const handleSaveGrade = (submissionId: string) => {
    startTransition(async () => {
      const res = await gradeTextSubmissionAction({
        submissionId,
        score: scores[submissionId] ?? 85,
        feedback: feedbacks[submissionId] ?? '',
      });
      showToast(res.message, res.success ? 'success' : 'error');
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/assignments"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Tugas
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant="indigo">{assignment.classes?.name || 'Kelas'}</Badge>
          <Badge variant="amber">+{assignment.exp_reward ?? 30} EXP</Badge>
        </div>
      </div>

      {/* Instruksi Tugas Teks */}
      <Card className="space-y-3 p-6">
        <h1 className="text-2xl font-black text-slate-800">{assignment.title}</h1>
        {assignment.due_date && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Calendar className="h-3.5 w-3.5" />
            Deadline: {formatDateID(assignment.due_date)}
          </p>
        )}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-1 text-[11px] font-extrabold uppercase text-slate-400">
            Instruksi Tugas
          </p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {assignment.description}
          </p>
        </div>
      </Card>

      {isGuru ? (
        <div className="space-y-4">
          <h2 className="text-sm font-extrabold uppercase text-slate-500">
            Pengumpulan Tugas Siswa ({teacherRows.length} Siswa)
          </h2>

          {teacherRows.length === 0 ? (
            <Card className="p-6 text-center text-xs text-slate-400">
              Belum ada siswa yang terdaftar di kelas ini.
            </Card>
          ) : (
            teacherRows.map((row) => {
              const sub = row.submission;
              return (
                <Card key={row.studentId} className="space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-800">
                        {row.studentName}
                      </h3>
                      <p className="text-xs text-slate-400">{row.studentEmail}</p>
                    </div>
                    {sub?.video_url ? (
                      sub.score !== null && sub.score !== undefined ? (
                        <Badge variant="emerald">Nilai: {sub.score}</Badge>
                      ) : (
                        <Badge variant="indigo">Sudah Mengumpulkan</Badge>
                      )
                    ) : (
                      <Badge variant="slate">Belum Mengumpulkan</Badge>
                    )}
                  </div>

                  {sub?.video_url && (
                    <>
                      <VideoPreview url={sub.video_url} />

                      {sub.student_note && (
                        <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                          <span className="font-bold text-slate-500">Catatan Siswa: </span>
                          {sub.student_note}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                          Nilai:
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={scores[sub.id] ?? 85}
                            onChange={(e) =>
                              setScores((prev) => ({
                                ...prev,
                                [sub.id]: Number(e.target.value),
                              }))
                            }
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                          />
                        </label>
                        <input
                          type="text"
                          value={feedbacks[sub.id] ?? ''}
                          onChange={(e) =>
                            setFeedbacks((prev) => ({
                              ...prev,
                              [sub.id]: e.target.value,
                            }))
                          }
                          placeholder="Catatan penilaian singkat (opsional)..."
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <Button
                          size="xs"
                          loading={isPending}
                          onClick={() => handleSaveGrade(sub.id)}
                        >
                          Simpan Nilai
                        </Button>
                      </div>

                      <SubmissionComments submissionId={sub.id} comments={row.comments} />
                    </>
                  )}
                </Card>
              );
            })
          )}
        </div>
      ) : (
        <Card className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-800">
              Pengumpulan Link Video Tugas
            </h2>
            {mySubmission?.score !== null && mySubmission?.score !== undefined && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Nilai: {mySubmission.score}
              </span>
            )}
          </div>

          {mySubmission?.feedback && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-900">
              <strong className="block">Catatan Penilaian Guru:</strong>
              {mySubmission.feedback}
            </div>
          )}

          {mySubmission?.video_url && <VideoPreview url={mySubmission.video_url} />}

          <form onSubmit={handleStudentSubmit} className="space-y-4">
            <input type="hidden" name="assignmentId" value={assignment.id} />

            <div>
              <label
                htmlFor="videoUrl"
                className="mb-1 block text-xs font-bold text-slate-600"
              >
                Tautan / Link Video (YouTube, Google Drive, TikTok, Vimeo, dll.)
              </label>
              <div className="relative">
                <Link2 className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="videoUrl"
                  name="videoUrl"
                  type="url"
                  required
                  defaultValue={mySubmission?.video_url || ''}
                  placeholder="https://youtube.com/watch?v=... atau https://drive.google.com/..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="studentNote"
                className="mb-1 block text-xs font-bold text-slate-600"
              >
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                id="studentNote"
                name="studentNote"
                rows={2}
                defaultValue={mySubmission?.student_note || ''}
                placeholder="Tambahkan keterangan singkat tentang video tugas Anda..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <Button type="submit" variant="student" size="sm" loading={isPending}>
              {mySubmission?.video_url ? 'Perbarui Link Video' : 'Kumpulkan Tugas Video'}
            </Button>
          </form>

          {mySubmission?.id && (
            <SubmissionComments submissionId={mySubmission.id} comments={myComments} />
          )}
        </Card>
      )}
    </div>
  );
}
