'use client';

import React, { useMemo, useState, useTransition } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Paperclip,
  PlusCircle,
  Search,
  Trash2,
} from 'lucide-react';
import type { ClassRoom, Material, UserRole } from '@/types';
import {
  completeMaterialAction,
  createMaterialAction,
  deleteMaterialAction,
  getAttachmentSignedUrlAction,
} from '@/services/material.service';
import { createClient } from '@/lib/supabase/client';
import { MAX_ATTACHMENT_SIZE_BYTES } from '@/lib/constants/gamification';
import { formatDateID, formatFileSize } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/ToastProvider';

interface MaterialsClientProps {
  role: UserRole;
  classes: Pick<ClassRoom, 'id' | 'name'>[];
  materials: Material[];
}

const ALLOWED_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export function MaterialsClient({
  role,
  classes,
  materials,
}: MaterialsClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const pageSize = 6;
  const isGuru = role === 'guru';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q)
    );
  }, [materials, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const file = formData.get('attachment');
    const classId = String(formData.get('classId') || '');

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        showToast('Ukuran lampiran maksimal 10 MB.', 'error');
        return;
      }
      if (file.type && !ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
        showToast(
          'Format file tidak didukung. Gunakan PDF, TXT, DOCX, PPTX, PNG, atau JPG.',
          'error'
        );
        return;
      }
    }

    setIsUploading(true);
    try {
      if (file instanceof File && file.size > 0) {
        const supabase = createClient();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `${classId}/${Date.now()}_${safeName}`;
        const contentType = file.type || 'application/pdf';

        const { error: uploadErr } = await supabase.storage
          .from('material-attachments')
          .upload(storagePath, file, {
            contentType,
            upsert: false,
          });

        if (uploadErr) {
          showToast(`Gagal mengunggah lampiran: ${uploadErr.message}`, 'error');
          return;
        }

        // Hapus binary file dari FormData agar tidak melebihi batas payload 4.5 MB Vercel
        formData.delete('attachment');
        formData.set('attachmentPath', storagePath);
        formData.set('attachmentName', file.name);
        formData.set('attachmentSize', String(file.size));
        formData.set('attachmentMimeType', contentType);
      }

      startTransition(async () => {
        try {
          const res = await createMaterialAction(formData);
          showToast(res.message, res.success ? 'success' : 'error');
          if (res.success) form.reset();
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Gagal menyimpan materi.',
            'error'
          );
        }
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleComplete = (materialId: string) => {
    startTransition(async () => {
      const res = await completeMaterialAction(materialId);
      showToast(res.message, res.success ? 'success' : 'error');
    });
  };

  const handleDownload = (attachmentId: string) => {
    startTransition(async () => {
      const res = await getAttachmentSignedUrlAction(attachmentId);
      if (res.success && res.url) {
        window.open(res.url, '_blank', 'noopener,noreferrer');
      } else {
        showToast(res.message || 'Gagal mengunduh lampiran.', 'error');
      }
    });
  };

  const handleDelete = () => {
    if (!deleteId) return;
    startTransition(async () => {
      const res = await deleteMaterialAction(deleteId);
      showToast(res.message, res.success ? 'success' : 'error');
      setDeleteId(null);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-800">Materi Pembelajaran</h1>
          <p className="text-xs text-slate-500">
            Baca modul pembelajaran dan unduh lampiran dari kelas Anda.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul atau kategori materi..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="Belum Ada Materi"
          description="Belum ada materi pembelajaran yang cocok dengan filter saat ini."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {paged.map((mat) => (
            <Card key={mat.id} className="flex flex-col justify-between gap-4 p-5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="indigo">{mat.classes?.name || 'Kelas'}</Badge>
                    <Badge variant="slate">{mat.category}</Badge>
                  </div>
                  <Badge variant="amber">+{mat.exp_reward} EXP</Badge>
                </div>
                <h2 className="text-base font-extrabold text-slate-800">{mat.title}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {mat.content}
                </p>
                <p className="mt-3 text-[11px] text-slate-400">
                  Diunggah oleh {mat.creator?.full_name || 'Guru'} •{' '}
                  {formatDateID(mat.created_at)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap gap-2">
                  {(mat.attachments || []).map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => handleDownload(att.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>{att.file_name}</span>
                      <span className="text-[10px] text-slate-400">
                        ({formatFileSize(att.file_size)})
                      </span>
                      <Download className="h-3 w-3 text-indigo-600" />
                    </button>
                  ))}
                </div>

                {!isGuru ? (
                  mat.is_completed ? (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Sudah Dipelajari
                    </span>
                  ) : (
                    <Button
                      variant="student"
                      size="xs"
                      loading={isPending}
                      onClick={() => handleComplete(mat.id)}
                    >
                      Tandai Selesai (+{mat.exp_reward} EXP)
                    </Button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteId(mat.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={filtered.length}
        onPageChange={setPage}
      />

      {isGuru && classes.length > 0 && (
        <Card className="p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-slate-800">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            Unggah Materi Pembelajaran Baru
          </h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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
                placeholder="Judul Materi"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 sm:col-span-2"
              />
              <input
                type="text"
                name="category"
                placeholder="Kategori / Bab"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <textarea
              name="content"
              rows={4}
              required
              placeholder="Tuliskan isi atau ringkasan materi pembelajaran..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  name="attachment"
                  accept=".pdf,.txt,.docx,.pptx,.png,.jpg,.jpeg"
                  className="text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-indigo-700"
                />
                <span className="text-[11px] text-slate-400">
                  Maks 10 MB (PDF, TXT, DOCX, PPTX, PNG/JPG)
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  EXP:
                  <input
                    type="number"
                    name="expReward"
                    defaultValue={20}
                    min={0}
                    max={200}
                    className="w-20 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                  />
                </label>
                <Button type="submit" loading={isPending || isUploading} size="sm">
                  {isUploading ? 'Mengunggah Lampiran...' : 'Publikasikan Materi'}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={isPending}
        title="Hapus Materi Pembelajaran?"
        message="Materi beserta lampiran filenya akan dihapus permanen dari kelas."
        confirmLabel="Ya, Hapus Materi"
      />
    </div>
  );
}
