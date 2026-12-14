'use client';

import React, { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Film,
  Gift,
  ListOrdered,
  MessageSquare,
  Pause,
  Play,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type {
  UserRole,
  Video,
  VideoComment,
  VideoNote,
  VideoProgress,
} from '@/types';
import {
  addVideoCommentAction,
  addVideoNoteAction,
  claimVideoExpAction,
  deleteVideoNoteAction,
  updateVideoProgressAction,
} from '@/services/video.service';
import { formatDateID, formatTimeMMSS, parseYouTubeId } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';

interface VideoPlayerClientProps {
  role: UserRole;
  video: Video;
  signedVideoUrl: string | null;
  initialProgress: VideoProgress | null;
  notes: VideoNote[];
  comments: VideoComment[];
}

export function VideoPlayerClient({
  role,
  video,
  signedVideoUrl,
  initialProgress,
  notes,
  comments,
}: VideoPlayerClientProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isGuru = role === 'guru';

  const [currentSec, setCurrentSec] = useState(
    initialProgress?.watched_seconds || 0
  );
  const [progressPercent, setProgressPercent] = useState(
    initialProgress?.progress_percent || 0
  );
  const [expClaimed, setExpClaimed] = useState(
    initialProgress?.exp_claimed || false
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const currentSecRef = useRef<number>(initialProgress?.watched_seconds || 0);
  const lastSyncedSecRef = useRef<number>(initialProgress?.watched_seconds || 0);

  const chapters = video.chapters || [];
  const activeChapter =
    chapters.reduce(
      (acc, c) => (currentSec >= c.timeSec ? c : acc),
      chapters[0]
    ) || null;
  const ytId = video.source_type === 'youtube' ? parseYouTubeId(video.source_url) : null;

  // Sinkronkan progres tontonan siswa ke server secara berkala
  const syncProgressToServer = async (sec: number) => {
    if (isGuru) return;
    if (Math.abs(sec - lastSyncedSecRef.current) < 4 && sec < video.duration_seconds) {
      return;
    }
    lastSyncedSecRef.current = sec;
    const res = await updateVideoProgressAction(video.id, sec);
    if (res.success) {
      setProgressPercent((prev) => Math.max(prev, res.progressPercent));
    }
  };

  // Timer untuk mode interaktif & YouTube
  useEffect(() => {
    if (video.source_type === 'interactive' && isPlaying) {
      const interval = setInterval(() => {
        const next = Math.min(video.duration_seconds, currentSecRef.current + 0.5 * speed);
        currentSecRef.current = next;
        setCurrentSec(next);
        if (next >= video.duration_seconds) {
          setIsPlaying(false);
        }
        const pct = Math.min(
          100,
          Math.round((next / Math.max(15, video.duration_seconds)) * 100)
        );
        setProgressPercent((p) => Math.max(p, pct));
        void syncProgressToServer(next);
      }, 500);
      return () => clearInterval(interval);
    }

    if (video.source_type === 'youtube' && !isGuru) {
      const interval = setInterval(() => {
        const next = Math.min(video.duration_seconds, currentSecRef.current + 5);
        currentSecRef.current = next;
        setCurrentSec(next);
        const pct = Math.min(
          100,
          Math.round((next / Math.max(15, video.duration_seconds)) * 100)
        );
        setProgressPercent((p) => Math.max(p, pct));
        void syncProgressToServer(next);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [video.id, video.source_type, video.duration_seconds, isPlaying, speed, isGuru]);

  const seekTo = (sec: number) => {
    const clamped = Math.max(0, Math.min(video.duration_seconds, sec));
    currentSecRef.current = clamped;
    setCurrentSec(clamped);
    if (htmlVideoRef.current) {
      htmlVideoRef.current.currentTime = clamped;
    }
  };

  const handleSpeedChange = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    if (htmlVideoRef.current) {
      htmlVideoRef.current.playbackRate = nextSpeed;
    }
  };

  const handleClaimExp = () => {
    startTransition(async () => {
      await updateVideoProgressAction(video.id, Math.max(currentSec, video.duration_seconds * 0.85));
      const res = await claimVideoExpAction(video.id);
      showToast(res.message, res.success ? 'success' : 'warning');
      if (res.success) {
        setExpClaimed(true);
        setProgressPercent(100);
      }
    });
  };

  const handleAddNote = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get('noteText') || '');
    startTransition(async () => {
      const res = await addVideoNoteAction(video.id, currentSec, text);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) form.reset();
    });
  };

  const handleDeleteNote = (noteId: string) => {
    startTransition(async () => {
      const res = await deleteVideoNoteAction(video.id, noteId);
      showToast(res.message, res.success ? 'info' : 'error');
    });
  };

  const handleAddComment = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get('content') || '');
    startTransition(async () => {
      const res = await addVideoCommentAction(video.id, text);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) form.reset();
    });
  };

  const canClaim = !isGuru && !expClaimed && progressPercent >= 80;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/videos"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Galeri Video
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant="indigo">{video.classes?.name || 'Kelas'}</Badge>
          <Badge variant="amber">+{video.exp_reward} EXP</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-xl">
            {video.source_type === 'youtube' && ytId ? (
              <div className="aspect-video w-full bg-black">
                <iframe
                  className="h-full w-full"
                  src={`https://www.youtube.com/embed/${ytId}?rel=0`}
                  title={video.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : video.source_type === 'video' && (signedVideoUrl || video.source_url) ? (
              <div className="aspect-video w-full bg-black">
                <video
                  ref={htmlVideoRef}
                  controls
                  className="h-full w-full"
                  src={signedVideoUrl || video.source_url}
                  onLoadedMetadata={() => {
                    if (
                      htmlVideoRef.current &&
                      initialProgress?.watched_seconds &&
                      initialProgress.watched_seconds < video.duration_seconds
                    ) {
                      htmlVideoRef.current.currentTime = initialProgress.watched_seconds;
                    }
                  }}
                  onTimeUpdate={(e) => {
                    const sec = e.currentTarget.currentTime;
                    const dur = e.currentTarget.duration || video.duration_seconds;
                    setCurrentSec(sec);
                    const pct = Math.min(100, Math.round((sec / dur) * 100));
                    setProgressPercent((p) => Math.max(p, pct));
                    void syncProgressToServer(sec);
                  }}
                />
              </div>
            ) : (
              <>
                <div
                  className={`flex aspect-video w-full flex-col justify-between bg-gradient-to-br ${video.gradient} p-6 text-white sm:p-10`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-white/85">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 backdrop-blur">
                      <Film className="h-3.5 w-3.5" /> Mode Presentasi Interaktif
                    </span>
                    <span className="rounded-full bg-black/25 px-3 py-1">
                      {video.category}
                    </span>
                  </div>

                  <div className="my-auto py-4">
                    <h2 className="mb-3 text-xl font-black sm:text-3xl">
                      {activeChapter?.slideTitle || activeChapter?.label || video.title}
                    </h2>
                    <ul className="space-y-2 text-sm font-medium text-white/95 sm:text-base">
                      {(activeChapter?.slidePoints || []).map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-amber-300" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/45 p-3.5 text-xs font-medium text-amber-100 backdrop-blur-md sm:text-sm">
                    {activeChapter?.subtitle || video.description}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 bg-slate-900 px-5 py-3.5 text-white">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentSec >= video.duration_seconds) setCurrentSec(0);
                      setIsPlaying((p) => !p);
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 transition hover:bg-indigo-500"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={video.duration_seconds}
                    value={Math.floor(currentSec)}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    className="flex-1 cursor-pointer accent-indigo-500"
                  />

                  <span className="shrink-0 font-mono text-xs text-slate-300">
                    {formatTimeMMSS(currentSec)} / {formatTimeMMSS(video.duration_seconds)}
                  </span>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
                    {[1, 1.25, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => handleSpeedChange(spd)}
                        className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                          speed === spd
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <Card className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-xl font-black text-slate-800">{video.title}</h1>
              <p className="mt-1 text-sm text-slate-600">{video.description}</p>
              <p className="mt-2 text-xs text-slate-400">
                Oleh {video.creator?.full_name || 'Guru'} • Durasi{' '}
                {formatTimeMMSS(video.duration_seconds)}
              </p>
            </div>

            {!isGuru && (
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span className="text-xs font-bold text-slate-500">
                  Progres Tontonan:{' '}
                  <strong className="text-indigo-700">{progressPercent}%</strong>
                </span>
                {expClaimed ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-4 py-2.5 text-xs font-extrabold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" /> Selesai (+{video.exp_reward} EXP)
                  </span>
                ) : (
                  <Button
                    variant="student"
                    size="sm"
                    disabled={!canClaim}
                    loading={isPending}
                    onClick={handleClaimExp}
                  >
                    <Gift className="h-4 w-4" />
                    {canClaim
                      ? `Selesaikan & Klaim +${video.exp_reward} EXP`
                      : 'Tonton min. 80% untuk Klaim EXP'}
                  </Button>
                )}
              </div>
            )}
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="flex items-center gap-2 font-extrabold text-slate-800">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Tanya Jawab Video ({comments.length})
            </h3>
            <div className="max-h-60 space-y-2.5 overflow-y-auto">
              {comments.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Belum ada pertanyaan. Jadilah yang pertama bertanya!
                </p>
              ) : (
                comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span
                        className={`text-xs font-bold ${
                          c.author?.role === 'guru'
                            ? 'text-indigo-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {c.author?.full_name} (
                        {c.author?.role === 'guru' ? 'Guru' : 'Siswa'})
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateID(c.created_at)}
                      </span>
                    </div>
                    <p className="text-slate-700">{c.content}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                name="content"
                required
                placeholder="Tulis pertanyaan atau tanggapan tentang video ini..."
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
              <Button type="submit" size="sm" loading={isPending}>
                Kirim
              </Button>
            </form>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <ListOrdered className="h-4 w-4 text-indigo-600" />
              Daftar Bab / Timestamp
            </h3>
            <div className="space-y-2">
              {chapters.map((c, idx) => (
                <button
                  key={`${c.timeSec}-${idx}`}
                  type="button"
                  onClick={() => seekTo(c.timeSec)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50/50"
                >
                  <span className="text-xs font-bold text-slate-700">
                    {idx + 1}. {c.label}
                  </span>
                  <span className="shrink-0 rounded bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                    {formatTimeMMSS(c.timeSec)}
                  </span>
                </button>
              ))}
            </div>
          </Card>

          {!isGuru && (
            <Card className="space-y-3 p-5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                <StickyNote className="h-4 w-4 text-amber-500" />
                Catatan Pribadi Saya
              </h3>
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  name="noteText"
                  rows={2}
                  required
                  placeholder={`Tulis catatan penting pada ${formatTimeMMSS(currentSec)}...`}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-amber-500"
                />
                <Button
                  type="submit"
                  variant="amber"
                  size="sm"
                  loading={isPending}
                  className="w-full"
                >
                  Simpan Catatan ({formatTimeMMSS(currentSec)})
                </Button>
              </form>

              <div className="max-h-64 space-y-2 overflow-y-auto border-t border-slate-100 pt-2">
                {notes.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada catatan pribadi.</p>
                ) : (
                  notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => seekTo(n.timestamp_seconds)}
                          className="rounded bg-amber-200 px-2 py-0.5 font-mono font-bold text-amber-900"
                        >
                          {formatTimeMMSS(n.timestamp_seconds)}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n.id)}
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-slate-700">{n.note_text}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
