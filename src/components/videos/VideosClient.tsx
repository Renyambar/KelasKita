'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Clock,
  Play,
  PlusCircle,
  Search,
  Star,
  Trash2,
  Users,
  Video as VideoIcon,
} from 'lucide-react';
import type { ClassRoom, UserRole, Video, VideoProgress } from '@/types';
import { createVideoAction, deleteVideoAction } from '@/services/video.service';
import { createClient } from '@/lib/supabase/client';
import { MAX_VIDEO_SIZE_BYTES } from '@/lib/constants/gamification';
import { formatDateID, formatTimeMMSS } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/ToastProvider';

interface MonitoringRow {
  videoId: string;
  studentId: string;
  studentName: string;
  percent: number;
  completed: boolean;
  updatedAt: string | null;
}

interface VideosClientProps {
  role: UserRole;
  classes: Pick<ClassRoom, 'id' | 'name'>[];
  videos: Video[];
  myProgress: VideoProgress[];
  monitoringRows: MonitoringRow[];
}

export function VideosClient({
  role,
  classes,
  videos,
  myProgress,
  monitoringRows,
}: VideosClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sourceMode, setSourceMode] = useState<'youtube' | 'video' | 'interactive'>('youtube');
  const [monitoringVideo, setMonitoringVideo] = useState<Video | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const isGuru = role === 'guru';
  const pageSize = 6;

  const progressMap = useMemo(
    () => new Map(myProgress.map((p) => [p.video_id, p])),
    [myProgress]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return videos;
    return videos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
    );
  }, [videos, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set('sourceType', sourceMode);
    const file = formData.get('videoFile');
    const classId = String(formData.get('classId') || '');

    if (sourceMode === 'video' && file instanceof File && file.size > 0) {
      if (file.size > MAX_VIDEO_SIZE_BYTES) {
        showToast('Ukuran file video maksimal 100 MB.', 'error');
        return;
      }
      if (file.type && !['video/mp4', 'video/webm', 'video/ogg'].includes(file.type)) {
        showToast('Format video harus MP4, WebM, atau OGG.', 'error');
        return;
      }
    }

    setIsUploading(true);
    try {
      if (sourceMode === 'video' && file instanceof File && file.size > 0) {
        const supabase = createClient();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `${classId}/${Date.now()}_${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from('video-files')
          .upload(storagePath, file, {
            contentType: file.type || 'video/mp4',
            upsert: false,
          });

        if (uploadErr) {
          showToast(`Gagal mengunggah video: ${uploadErr.message}`, 'error');
          return;
        }

        // Hapus binary video dari FormData agar tidak melebihi batas payload 4.5 MB Vercel
        formData.delete('videoFile');
        formData.set('uploadedVideoPath', storagePath);
      }

      startTransition(async () => {
        try {
          const res = await createVideoAction(formData);
          showToast(res.message, res.success ? 'success' : 'error');
          if (res.success) form.reset();
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Gagal menyimpan video.',
            'error'
          );
        }
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = () => {
    if (!deleteId) return;
    startTransition(async () => {
      const res = await deleteVideoAction(deleteId);
      showToast(res.message, res.success ? 'success' : 'error');
      setDeleteId(null);
    });
  };

  const activeMonitoringRows = monitoringVideo
    ? monitoringRows.filter((r) => r.videoId === monitoringVideo.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-800">Video Pembelajaran</h1>
          <p className="text-xs text-slate-500">
            Tonton video materi, simpan catatan per timestamp, dan raih EXP setelah
            menonton tuntas.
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
            placeholder="Cari judul atau topik video..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          icon={<VideoIcon className="h-6 w-6" />}
          title="Belum Ada Video Pembelajaran"
          description="Video yang ditambahkan guru untuk kelas Anda akan muncul di sini."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {paged.map((vid) => {
            const prog = !isGuru ? progressMap.get(vid.id) : undefined;
            const completedCount = monitoringRows.filter(
              (r) => r.videoId === vid.id && r.completed
            ).length;

            return (
              <Card
                key={vid.id}
                className="flex flex-col justify-between overflow-hidden transition hover:shadow-md"
              >
                <div>
                  <Link
                    href={`/videos/${vid.id}`}
                    className={`group relative flex h-40 flex-col justify-between bg-gradient-to-br ${vid.gradient} p-5 text-white`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-bold">
                        {vid.classes?.name || 'Kelas'}
                      </span>
                      {!isGuru ? (
                        prog?.is_completed ? (
                          <span className="rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-900">
                            Selesai
                          </span>
                        ) : prog && prog.progress_percent > 0 ? (
                          <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-900">
                            Progres {prog.progress_percent}%
                          </span>
                        ) : (
                          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                            Belum Ditonton
                          </span>
                        )
                      ) : (
                        <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-bold">
                          {completedCount} Selesai
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded bg-black/40 px-2 py-0.5 font-mono text-xs font-bold">
                        <Clock className="h-3 w-3" />
                        {formatTimeMMSS(vid.duration_seconds)}
                      </span>
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/25 backdrop-blur-md transition group-hover:scale-110">
                        <Play className="ml-0.5 h-5 w-5 fill-white" />
                      </div>
                    </div>
                  </Link>

                  <div className="p-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                      <span className="uppercase text-indigo-600">{vid.category}</span>
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />+
                        {vid.exp_reward} EXP
                      </span>
                    </div>
                    <h2 className="text-base font-extrabold leading-snug text-slate-800">
                      {vid.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {vid.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3">
                  <Link
                    href={`/videos/${vid.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-indigo-700"
                  >
                    <Play className="h-3 w-3 fill-white" />
                    {isGuru
                      ? 'Pratinjau'
                      : prog?.is_completed
                      ? 'Tonton Ulang'
                      : prog && prog.progress_percent > 0
                      ? 'Lanjutkan'
                      : 'Tonton Video'}
                  </Link>

                  {isGuru && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMonitoringVideo(vid)}
                        className="rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-200"
                        title="Monitoring Progres Siswa"
                      >
                        <Users className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(vid.id)}
                        className="rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-200"
                        title="Hapus Video"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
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
            Tambah Video Pembelajaran Baru
          </h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                name="classId"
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
                name="title"
                required
                placeholder="Judul Video Pembelajaran"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                name="category"
                placeholder="Kategori / Bab (mis: Aljabar)"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                name="description"
                placeholder="Deskripsi ringkas video..."
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <input
                type="number"
                name="durationSeconds"
                defaultValue={60}
                min={15}
                placeholder="Durasi (detik)"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <input
                type="number"
                name="expReward"
                defaultValue={25}
                min={5}
                max={200}
                placeholder="Reward EXP"
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSourceMode('youtube')}
                  className={`rounded-lg px-4 py-1.5 text-xs font-extrabold ${
                    sourceMode === 'youtube'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Link YouTube / URL Video Eksternal
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('video')}
                  className={`rounded-lg px-4 py-1.5 text-xs font-extrabold ${
                    sourceMode === 'video'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Unggah File Video (Supabase Storage)
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('interactive')}
                  className={`rounded-lg px-4 py-1.5 text-xs font-extrabold ${
                    sourceMode === 'interactive'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Mode Presentasi Interaktif
                </button>
              </div>

              {sourceMode === 'youtube' ? (
                <input
                  type="url"
                  name="sourceUrl"
                  required
                  placeholder="Tempel link YouTube (https://youtube.com/watch?v=...) atau URL .mp4"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                />
              ) : sourceMode === 'video' ? (
                <input
                  type="file"
                  name="videoFile"
                  accept="video/mp4,video/webm,video/ogg"
                  required
                  className="w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-100 file:px-3 file:py-1.5 file:font-bold file:text-indigo-700"
                />
              ) : (
                <p className="text-xs text-slate-600">
                  Mode Presentasi Interaktif menampilkan slide materi berdasarkan Daftar Bab /
                  Timestamp di bawah ini tanpa memerlukan URL video eksternal.
                </p>
              )}
            </div>

            <textarea
              name="chaptersRaw"
              rows={3}
              placeholder={
                'Daftar Bab / Timestamp (opsional, 1 per baris):\n00:00 | Pengenalan Materi\n00:30 | Pembahasan Contoh Soal'
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs"
            />

            <div className="flex justify-end">
              <Button type="submit" loading={isPending || isUploading} size="sm">
                {isUploading ? 'Mengunggah Video...' : 'Publikasikan Video'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Modal
        open={!!monitoringVideo}
        onClose={() => setMonitoringVideo(null)}
        title={monitoringVideo?.title}
        subtitle={`Live Monitoring Tontonan Siswa • ${monitoringVideo?.classes?.name || ''}`}
      >
        <div className="max-h-[65vh] overflow-y-auto p-6">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-400">
                <th className="py-2.5">Nama Siswa</th>
                <th className="py-2.5 text-center">Status</th>
                <th className="py-2.5 text-center">Progres</th>
                <th className="py-2.5 text-right">Terakhir Aktif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeMonitoringRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Belum ada data aktivitas siswa untuk video ini.
                  </td>
                </tr>
              ) : (
                activeMonitoringRows.map((row) => (
                  <tr key={row.studentId}>
                    <td className="py-3 font-bold text-slate-800">{row.studentName}</td>
                    <td className="py-3 text-center">
                      {row.completed ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-700">
                          Selesai Ditonton
                        </span>
                      ) : row.percent > 0 ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                          Menonton {row.percent}%
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-500">
                          Belum Ditonton
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-center font-extrabold text-indigo-700">
                      {row.percent}%
                    </td>
                    <td className="py-3 text-right text-slate-500">
                      {row.updatedAt ? formatDateID(row.updatedAt) : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Modal>

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={isPending}
        title="Hapus Video Pembelajaran?"
        message="Video beserta data progres tontonan siswa akan dihapus permanen."
        confirmLabel="Ya, Hapus Video"
      />
    </div>
  );
}
