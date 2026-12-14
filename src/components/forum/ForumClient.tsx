'use client';

import React, { useState, useTransition } from 'react';
import {
  Megaphone,
  MessagesSquare,
  Pin,
  PinOff,
  Send,
  Trash2,
} from 'lucide-react';
import type { ClassRoom, ForumPost, UserRole } from '@/types';
import {
  addForumReplyAction,
  createForumPostAction,
  deleteForumPostAction,
  togglePinPostAction,
} from '@/services/forum.service';
import { formatDateID } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/ToastProvider';

export function ForumClient({
  currentUserId,
  role,
  classes,
  posts,
}: {
  currentUserId: string;
  role: UserRole;
  classes: Pick<ClassRoom, 'id' | 'name'>[];
  posts: ForumPost[];
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const isGuru = role === 'guru';
  const pageSize = 8;

  const totalPages = Math.max(1, Math.ceil(posts.length / pageSize));
  const paged = posts.slice((page - 1) * pageSize, page * pageSize);

  const handleCreatePost = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createForumPostAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) form.reset();
    });
  };

  const handleReply = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await addForumReplyAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) form.reset();
    });
  };

  const handleTogglePin = (postId: string, nextPinned: boolean) => {
    startTransition(async () => {
      const res = await togglePinPostAction(postId, nextPinned);
      showToast(res.message, res.success ? 'info' : 'error');
    });
  };

  const handleDelete = () => {
    if (!deleteId) return;
    startTransition(async () => {
      const res = await deleteForumPostAction(deleteId);
      showToast(res.message, res.success ? 'info' : 'error');
      setDeleteId(null);
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-800">Forum Diskusi Kelas</h1>
        <p className="text-xs text-slate-500">
          Ajukan pertanyaan, baca pengumuman guru, dan berdiskusi bersama teman sekelas.
        </p>
      </div>

      {classes.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-extrabold text-slate-800">
            Buat Topik Diskusi Baru
          </h2>
          <form onSubmit={handleCreatePost} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                name="classId"
                required
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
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
                placeholder="Judul topik diskusi..."
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm sm:col-span-2"
              />
            </div>

            <textarea
              name="content"
              rows={3}
              required
              placeholder="Tulis pertanyaan, diskusi, atau pengumuman..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              {isGuru ? (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-indigo-700">
                  <input
                    type="checkbox"
                    name="isAnnouncement"
                    value="true"
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Tandai sebagai Pengumuman Resmi (Sematkan &amp; Notifikasi Siswa)
                </label>
              ) : (
                <span className="text-[11px] font-semibold text-emerald-700">
                  +10 EXP untuk topik diskusi pertama!
                </span>
              )}

              <Button type="submit" size="sm" loading={isPending}>
                <Send className="h-3.5 w-3.5" /> Kirim Topik
              </Button>
            </div>
          </form>
        </Card>
      )}

      {paged.length === 0 ? (
        <EmptyState
          icon={<MessagesSquare className="h-6 w-6" />}
          title="Belum Ada Topik Diskusi"
          description="Mulai percakapan dengan membuat topik diskusi pertama di kelas Anda."
        />
      ) : (
        <div className="space-y-4">
          {paged.map((p) => {
            const canDelete = isGuru || p.author_id === currentUserId;
            return (
              <Card
                key={p.id}
                className={`space-y-4 p-5 ${
                  p.is_pinned ? 'border-amber-300 ring-1 ring-amber-200' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      {p.is_announcement && (
                        <Badge variant="indigo">
                          <Megaphone className="h-3 w-3" /> Pengumuman
                        </Badge>
                      )}
                      {p.is_pinned && <Badge variant="amber">Disematkan</Badge>}
                      <Badge variant="slate">{p.classes?.name || 'Kelas'}</Badge>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-800">
                      {p.title}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Oleh {p.author?.full_name} (
                      {p.author?.role === 'guru' ? 'Guru' : 'Siswa'}) •{' '}
                      {formatDateID(p.created_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isGuru && (
                      <button
                        type="button"
                        onClick={() => handleTogglePin(p.id, !p.is_pinned)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 hover:bg-amber-100"
                      >
                        {p.is_pinned ? (
                          <>
                            <PinOff className="h-3.5 w-3.5" /> Lepas
                          </>
                        ) : (
                          <>
                            <Pin className="h-3.5 w-3.5" /> Sematkan
                          </>
                        )}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteId(p.id)}
                        className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        title="Hapus Postingan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="whitespace-pre-line text-sm text-slate-700">{p.content}</p>

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  {(p.replies || []).map((r) => (
                    <div key={r.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <span
                        className={`font-bold ${
                          r.author?.role === 'guru'
                            ? 'text-indigo-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {r.author?.full_name}
                      </span>
                      <span className="ml-2 text-slate-400">
                        {formatDateID(r.created_at)}
                      </span>
                      <p className="mt-1 text-slate-700">{r.content}</p>
                    </div>
                  ))}

                  <form onSubmit={handleReply} className="flex gap-2 pt-1">
                    <input type="hidden" name="postId" value={p.id} />
                    <input
                      type="text"
                      name="content"
                      required
                      placeholder="Tulis balasan..."
                      className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs outline-none focus:border-indigo-500"
                    />
                    <Button type="submit" variant="secondary" size="xs" loading={isPending}>
                      Balas
                    </Button>
                  </form>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={posts.length}
        onPageChange={setPage}
      />

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={isPending}
        title="Hapus Postingan Forum?"
        message="Postingan beserta seluruh balasannya akan dihapus secara permanen."
        confirmLabel="Ya, Hapus"
      />
    </div>
  );
}
