'use client';

import React, { useRef, useState, useTransition } from 'react';
import {
  Award,
  Camera,
  Clock,
  Crown,
  Flame,
  KeyRound,
  Lock,
  Medal,
  MessageSquare,
  PlayCircle,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { Badge, ExpTransaction, Profile, UserBadge } from '@/types';
import {
  getLevelInfo,
  MAX_AVATAR_SIZE_BYTES,
} from '@/lib/constants/gamification';
import { formatDateID } from '@/lib/utils';
import {
  changePasswordAction,
  deleteAvatarAction,
  updateProfileAction,
  uploadAvatarAction,
} from '@/services/auth.actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useToast } from '@/components/ui/ToastProvider';

const ICON_MAP: Record<string, React.ReactNode> = {
  award: <Award className="h-5 w-5" />,
  trophy: <Trophy className="h-5 w-5" />,
  crown: <Crown className="h-5 w-5" />,
  flame: <Flame className="h-5 w-5" />,
  play: <PlayCircle className="h-5 w-5" />,
  comments: <MessageSquare className="h-5 w-5" />,
};

export function ProfileClient({
  profile,
  allBadges,
  userBadges,
  expHistory,
}: {
  profile: Profile;
  allBadges: Badge[];
  userBadges: UserBadge[];
  expHistory: ExpTransaction[];
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [isAvatarPending, startAvatarTransition] = useTransition();
  const [isPwdPending, startPwdTransition] = useTransition();

  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [confirmDeleteAvatar, setConfirmDeleteAvatar] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isGuru = profile.role === 'guru';
  const lvl = getLevelInfo(profile.total_exp);
  const ownedBadgeIds = new Set(userBadges.map((ub) => ub.badge_id));

  const handleUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateProfileAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
    });
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      showToast('Ukuran foto profil maksimal 2 MB.', 'error');
      e.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.set('avatar', file);

    startAvatarTransition(async () => {
      const res = await uploadAvatarAction(formData);
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success && res.avatarUrl) {
        setAvatarUrl(res.avatarUrl);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    });
  };

  const handleDeleteAvatar = () => {
    startAvatarTransition(async () => {
      const res = await deleteAvatarAction();
      showToast(res.message, res.success ? 'info' : 'error');
      if (res.success) {
        setAvatarUrl(null);
      }
      setConfirmDeleteAvatar(false);
    });
  };

  const handleChangePassword = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPwdFeedback(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startPwdTransition(async () => {
      const res = await changePasswordAction(formData);
      setPwdFeedback({ ok: res.success, text: res.message });
      showToast(res.message, res.success ? 'success' : 'error');
      if (res.success) {
        form.reset();
      }
    });
  };

  return (
    <div className="space-y-6">
      {!isGuru && (
        <div
          className={`rounded-3xl bg-gradient-to-r ${lvl.current.color} p-6 text-white shadow-lg sm:p-8`}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={profile.full_name}
                  className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white/40 object-cover shadow"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white/30 bg-white/15 text-2xl font-black">
                  {profile.full_name.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                  Profil Gamifikasi Siswa
                </span>
                <h1 className="mt-1 text-2xl font-black sm:text-3xl">
                  {profile.full_name}
                </h1>
                <p className="mt-0.5 text-sm font-bold text-amber-200">
                  Level {lvl.current.level} — {lvl.current.title}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-3xl font-black">
                {lvl.exp} <span className="text-base font-bold">EXP</span>
              </p>
              <p className="text-xs text-white/80">
                {lvl.next
                  ? `Target Level ${lvl.next.level}: ${lvl.next.minExp} EXP`
                  : 'Level Maksimal Tercapai!'}
              </p>
            </div>
          </div>
          <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-black/25">
            <div
              className="h-full rounded-full bg-amber-300 transition-all duration-500"
              style={{ width: `${lvl.progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Foto Profil & Pengaturan Akun */}
        <Card className="space-y-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-800">
              Foto Profil &amp; Informasi Akun
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase ${
                isGuru
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {isGuru ? 'Akun Guru' : 'Akun Siswa'}
            </span>
          </div>

          <div className="flex flex-col items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={profile.full_name}
                className="h-20 w-20 shrink-0 rounded-full border-2 border-white object-cover shadow-md"
              />
            ) : (
              <div
                className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-2xl font-black text-white shadow-md ${
                  isGuru
                    ? 'bg-gradient-to-br from-indigo-600 to-violet-600'
                    : 'bg-gradient-to-br from-emerald-500 to-teal-600'
                }`}
              >
                {profile.full_name.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="flex-1 space-y-2">
              <p className="text-xs font-bold text-slate-700">Foto Profil</p>
              <p className="text-[11px] text-slate-500">
                Format PNG, JPG, atau WEBP (maksimal 2 MB).
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant={isGuru ? 'primary' : 'student'}
                  loading={isAvatarPending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="h-3.5 w-3.5" />
                  {avatarUrl ? 'Ganti Foto' : 'Unggah Foto'}
                </Button>

                {avatarUrl && (
                  <Button
                    type="button"
                    size="xs"
                    variant="danger"
                    disabled={isAvatarPending}
                    onClick={() => setConfirmDeleteAvatar(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Foto
                  </Button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Email Akun
              </label>
              <input
                type="email"
                disabled
                value={profile.email}
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Nama Lengkap
              </label>
              <input
                type="text"
                name="fullName"
                required
                minLength={2}
                maxLength={100}
                defaultValue={profile.full_name}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <Button
              type="submit"
              variant={isGuru ? 'primary' : 'student'}
              size="sm"
              loading={isPending}
            >
              Simpan Profil
            </Button>
          </form>
        </Card>

        {/* Ubah Kata Sandi */}
        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-800">
                Ubah Kata Sandi
              </h2>
              <p className="text-xs text-slate-500">
                Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan.
              </p>
            </div>
          </div>

          {pwdFeedback && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
                pwdFeedback.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {pwdFeedback.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label
                htmlFor="currentPassword"
                className="mb-1 block text-xs font-bold text-slate-600"
              >
                Kata Sandi Saat Ini
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="currentPassword"
                  name="currentPassword"
                  type="password"
                  required
                  placeholder="Masukkan kata sandi saat ini"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="newPassword"
                className="mb-1 block text-xs font-bold text-slate-600"
              >
                Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  required
                  minLength={6}
                  maxLength={72}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="confirmNewPassword"
                className="mb-1 block text-xs font-bold text-slate-600"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="confirmNewPassword"
                  name="confirmNewPassword"
                  type="password"
                  required
                  minLength={6}
                  maxLength={72}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <Button type="submit" size="sm" loading={isPwdPending}>
              Perbarui Kata Sandi
            </Button>
          </form>
        </Card>
      </div>

      {!isGuru && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h3 className="mb-4 flex items-center gap-2 font-extrabold text-slate-800">
              <Medal className="h-5 w-5 text-amber-500" />
              Koleksi Lencana ({ownedBadgeIds.size}/{allBadges.length})
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {allBadges.map((b) => {
                const unlocked = ownedBadgeIds.has(b.id);
                return (
                  <div
                    key={b.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                      unlocked
                        ? 'border-slate-200 bg-white'
                        : 'border-dashed border-slate-200 bg-slate-50 opacity-55'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${b.color_class}`}
                    >
                      {ICON_MAP[b.icon] || <Award className="h-5 w-5" />}
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-slate-800">{b.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {b.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="mb-4 flex items-center gap-2 font-extrabold text-slate-800">
              <Clock className="h-5 w-5 text-indigo-500" />
              Riwayat Transaksi EXP
            </h3>
            <div className="max-h-72 space-y-2.5 overflow-y-auto">
              {expHistory.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada riwayat EXP.</p>
              ) : (
                expHistory.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-700">{h.reason}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateID(h.created_at)}
                      </p>
                    </div>
                    <span className="rounded-lg bg-emerald-100 px-2.5 py-1 font-extrabold text-emerald-700">
                      +{h.amount} EXP
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      <ConfirmModal
        open={confirmDeleteAvatar}
        onClose={() => setConfirmDeleteAvatar(false)}
        onConfirm={handleDeleteAvatar}
        loading={isAvatarPending}
        title="Hapus Foto Profil?"
        message="Foto profil Anda akan dihapus dan diganti dengan inisial nama."
        confirmLabel="Ya, Hapus Foto"
      />
    </div>
  );
}
