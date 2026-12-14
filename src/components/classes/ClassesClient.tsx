'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Copy,
  Edit3,
  LogOut,
  PlusCircle,
  School,
  Trash2,
  Users,
  ArrowRight,
} from 'lucide-react';
import type { ClassRoom, UserRole } from '@/types';
import {
  createClassAction,
  deleteClassAction,
  joinClassByCodeAction,
  leaveClassAction,
  updateClassAction,
} from '@/services/class.service';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { EmptyState } from '@/components/ui/States';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';

interface ClassesClientProps {
  role: UserRole;
  classes: ClassRoom[];
}

export function ClassesClient({ role, classes }: ClassesClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    id: string;
    name: string;
    mode: 'delete' | 'leave';
  } | null>(null);

  const isGuru = role === 'guru';

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createClassAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) form.reset();
    });
  };

  const handleJoin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await joinClassByCodeAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) form.reset();
    });
  };

  const handleUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateClassAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) setEditingClass(null);
    });
  };

  const handleConfirm = () => {
    if (!confirmTarget) return;
    startTransition(async () => {
      const res =
        confirmTarget.mode === 'delete'
          ? await deleteClassAction(confirmTarget.id)
          : await leaveClassAction(confirmTarget.id);
      showToast(res.message, res.success ? 'success' : 'error');
      setConfirmTarget(null);
    });
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`Kode kelas ${code} disalin!`, 'info');
    } catch {
      showToast(`Kode kelas: ${code}`, 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-800">
            {isGuru ? 'Manajemen Kelas' : 'Kelas Saya'}
          </h1>
          <p className="text-xs text-slate-500">
            {isGuru
              ? 'Kelola kelas yang Anda ampu, bagikan kode unik, dan pantau anggota kelas.'
              : 'Lihat daftar kelas yang diikuti atau gabung ke kelas baru dengan kode kelas.'}
          </p>
        </div>
      </div>

      {classes.length === 0 ? (
        <EmptyState
          icon={<School className="h-6 w-6" />}
          title="Belum Ada Kelas"
          description={
            isGuru
              ? 'Buat kelas pertama Anda menggunakan formulir di bawah ini.'
              : 'Masukkan kode kelas dari guru Anda untuk mulai belajar.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <Card key={cls.id} className="flex flex-col justify-between overflow-hidden">
              <div>
                <div className={`bg-gradient-to-r ${cls.color_gradient} p-5 text-white`}>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => copyCode(cls.code)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-0.5 font-mono text-xs font-bold transition hover:bg-black/40"
                      title="Klik untuk menyalin kode kelas"
                    >
                      {cls.code}
                      <Copy className="h-3 w-3" />
                    </button>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-white/90">
                      <Users className="h-3.5 w-3.5" /> {cls.member_count || 0} siswa
                    </span>
                  </div>
                  <h2 className="mt-3 text-xl font-black">{cls.name}</h2>
                  <p className="mt-0.5 text-xs text-white/85">
                    {cls.teacher?.full_name || 'Guru Pengampu'}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    {cls.description || 'Kelas pembelajaran aktif.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3">
                <Link
                  href={`/classes/${cls.id}`}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-indigo-600 hover:underline"
                >
                  Detail Kelas <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                {isGuru ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingClass(cls)}
                      className="rounded-lg bg-white p-1.5 text-slate-600 shadow-sm hover:text-indigo-600"
                      title="Edit Kelas"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmTarget({ id: cls.id, name: cls.name, mode: 'delete' })
                      }
                      className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      title="Hapus Kelas"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmTarget({ id: cls.id, name: cls.name, mode: 'leave' })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <LogOut className="h-3 w-3" /> Keluar
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {isGuru ? (
        <Card className="max-w-xl p-6">
          <h3 className="mb-3 flex items-center gap-2 font-extrabold text-slate-800">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            Buat Kelas Baru
          </h3>
          <form onSubmit={handleCreate} className="space-y-3">
            <input
              type="text"
              name="name"
              required
              minLength={2}
              placeholder="Nama Kelas (contoh: Matematika X-A)"
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
            <textarea
              name="description"
              rows={2}
              placeholder="Deskripsi singkat fokus materi kelas..."
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
            <Button type="submit" loading={isPending} size="sm">
              Buat Kelas &amp; Kode Unik
            </Button>
          </form>
        </Card>
      ) : (
        <Card className="max-w-md p-6">
          <h3 className="mb-3 font-extrabold text-slate-800">
            Gabung Kelas dengan Kode
          </h3>
          <form onSubmit={handleJoin} className="flex gap-2">
            <input
              type="text"
              name="code"
              required
              placeholder="Contoh: MTK-10A"
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm uppercase outline-none focus:border-emerald-500"
            />
            <Button type="submit" variant="student" loading={isPending} size="sm">
              Gabung
            </Button>
          </form>
        </Card>
      )}

      <Modal
        open={!!editingClass}
        onClose={() => setEditingClass(null)}
        title="Edit Informasi Kelas"
        maxWidthClass="max-w-md"
      >
        {editingClass && (
          <form onSubmit={handleUpdate} className="space-y-4 p-6">
            <input type="hidden" name="id" value={editingClass.id} />
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Nama Kelas
              </label>
              <input
                type="text"
                name="name"
                required
                defaultValue={editingClass.name}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Deskripsi
              </label>
              <textarea
                name="description"
                rows={3}
                defaultValue={editingClass.description}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setEditingClass(null)}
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
        open={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirm}
        loading={isPending}
        title={
          confirmTarget?.mode === 'delete'
            ? `Hapus Kelas "${confirmTarget?.name}"?`
            : `Keluar dari Kelas "${confirmTarget?.name}"?`
        }
        message={
          confirmTarget?.mode === 'delete'
            ? 'Seluruh materi, video, tugas, dan forum di kelas ini akan dihapus permanen.'
            : 'Anda tidak lagi dapat mengakses materi dan tugas di kelas ini sebelum bergabung kembali dengan kode kelas.'
        }
        confirmLabel={confirmTarget?.mode === 'delete' ? 'Ya, Hapus Kelas' : 'Ya, Keluar'}
      />
    </div>
  );
}
