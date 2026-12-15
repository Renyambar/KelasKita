'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  PlusCircle,
  Trash2,
  Video,
  ArrowRight,
} from 'lucide-react';
import type { Assignment, ClassRoom, UserRole } from '@/types';
import {
  createTextAssignmentAction,
  deleteAssignmentAction,
  updateTextAssignmentAction,
} from '@/services/assignment.service';
import { formatDateID } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/ToastProvider';

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export interface TextAssignmentRow extends Assignment {
  submitted: boolean;
  submissionCount: number;
  myScore: number | null;
  hasVideo: boolean;
}

interface AssignmentsClientProps {
  role: UserRole;
  classes: Pick<ClassRoom, 'id' | 'name'>[];
  assignments: TextAssignmentRow[];
  migrationPending?: boolean;
}

export function AssignmentsClient({
  role,
  classes,
  assignments,
  migrationPending = false,
}: AssignmentsClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isGuru = role === 'guru';
  const [editingAsg, setEditingAsg] = useState<TextAssignmentRow | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateTextAssignmentAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) {
        setEditingAsg(null);
      }
    });
  };

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const res = await createTextAssignmentAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) {
        form.reset();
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
        <h1 className="text-2xl font-black text-slate-800">Tugas Kelas</h1>
        <p className="text-xs text-slate-500">
          {isGuru
            ? 'Berikan instruksi tugas dalam bentuk teks, tinjau tautan video siswa, beri nilai, dan diskusikan di kolom komentar.'
            : 'Baca instruksi tugas dari guru, kumpulkan tautan video hasil tugasmu, dan lihat komentar guru.'}
        </p>
      </div>

      {migrationPending && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900">
          Database belum menjalankan migrasi{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
            supabase/migrations/0004_text_assignments_and_comments.sql
          </code>
          . Jalankan file SQL tersebut di Supabase Dashboard → SQL Editor agar fitur Tugas
          Teks, Link Video, dan Komentar aktif.
        </div>
      )}

      {assignments.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="Belum Ada Tugas"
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
                  <Badge variant="amber">+{asg.exp_reward ?? 30} EXP</Badge>
                  {asg.due_date && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <Calendar className="h-3 w-3" />
                      Deadline: {formatDateID(asg.due_date)}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-black text-slate-800">{asg.title}</h2>
                <p className="line-clamp-2 whitespace-pre-line text-xs text-slate-600">
                  {asg.description}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                {isGuru ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                    <Video className="h-3.5 w-3.5 text-indigo-600" />
                    {asg.submissionCount} Pengumpulan
                  </span>
                ) : asg.myScore !== null ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Nilai: {asg.myScore}
                  </span>
                ) : asg.hasVideo ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700">
                    <Video className="h-3.5 w-3.5" /> Video Terkumpul
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                    Belum Dikumpulkan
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
                    ? 'Periksa & Komentari'
                    : asg.hasVideo
                    ? 'Lihat & Komentar'
                    : 'Kumpulkan Link Video'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                {isGuru && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingAsg(asg)}
                      className="rounded-xl bg-slate-100 p-2.5 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                      title="Edit Tugas"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(asg.id)}
                      className="rounded-xl bg-rose-50 p-2.5 text-rose-600 hover:bg-rose-100"
                      title="Hapus Tugas"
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

      {isGuru && classes.length > 0 && !migrationPending && (
        <Card className="space-y-4 p-6">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-800">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            Buat Tugas Baru (Instruksi Teks)
          </h3>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                name="classId"
                required
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-indigo-500"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                name="title"
                required
                minLength={3}
                placeholder="Judul Tugas (mis: Praktik Presentasi / Video Eksperimen)"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 sm:col-span-2"
              />
            </div>

            <textarea
              name="description"
              rows={4}
              required
              minLength={5}
              placeholder="Tuliskan instruksi atau deskripsi tugas secara lengkap (siswa akan mengumpulkan hasil tugas dalam bentuk tautan video)..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  Deadline (Opsional):
                  <input
                    type="datetime-local"
                    name="dueDate"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  Reward EXP:
                  <input
                    type="number"
                    name="expReward"
                    defaultValue={30}
                    min={0}
                    max={300}
                    className="w-20 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  />
                </label>
              </div>

              <Button type="submit" loading={isPending} size="sm">
                Publikasikan Tugas
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Modal
        open={!!editingAsg}
        onClose={() => setEditingAsg(null)}
        title="Edit Tugas Kelas"
        subtitle={editingAsg?.classes?.name || ''}
        maxWidthClass="max-w-lg"
      >
        {editingAsg && (
          <form onSubmit={handleUpdate} className="space-y-4 p-6">
            <input type="hidden" name="id" value={editingAsg.id} />
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Judul Tugas
              </label>
              <input
                type="text"
                name="title"
                required
                minLength={3}
                defaultValue={editingAsg.title}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Instruksi Tugas (Teks)
              </label>
              <textarea
                name="description"
                rows={4}
                required
                minLength={5}
                defaultValue={editingAsg.description}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Deadline (Opsional)
                </label>
                <input
                  type="datetime-local"
                  name="dueDate"
                  defaultValue={toDateTimeLocal(editingAsg.due_date)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Reward EXP
                </label>
                <input
                  type="number"
                  name="expReward"
                  min={0}
                  max={300}
                  defaultValue={editingAsg.exp_reward ?? 30}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditingAsg(null)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" loading={isPending}>
                Simpan Perubahan
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={isPending}
        title="Hapus Tugas?"
        message="Seluruh pengumpulan video, nilai, dan komentar pada tugas ini akan dihapus permanen."
        confirmLabel="Ya, Hapus Tugas"
      />
    </div>
  );
}
