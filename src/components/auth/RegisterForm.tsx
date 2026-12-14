'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  User,
  Mail,
  Lock,
  BookOpenCheck,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { registerAction } from '@/services/auth.actions';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import type { UserRole } from '@/types';

interface RegisterFormProps {
  initialRole: UserRole;
  requireTeacherCode: boolean;
}

export function RegisterForm({
  initialRole,
  requireTeacherCode,
}: RegisterFormProps) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [role, setRole] = useState<UserRole>(initialRole);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const isGuru = role === 'guru';

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const formData = new FormData(e.currentTarget);
    formData.set('role', role);

    startTransition(async () => {
      const res = await registerAction(formData);
      if (res) {
        setFeedback({ ok: res.success, text: res.message });
        showToast(res.message, res.success ? 'success' : 'error');
      }
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-900 via-slate-900 to-emerald-900 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow ${
              isGuru
                ? 'bg-gradient-to-br from-indigo-600 to-violet-600'
                : 'bg-gradient-to-br from-emerald-500 to-teal-600'
            }`}
          >
            {isGuru ? (
              <BookOpenCheck className="h-5 w-5" />
            ) : (
              <GraduationCap className="h-5 w-5" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-800">
              {isGuru ? 'Daftar Akun Guru' : 'Daftar Akun Siswa'}
            </h1>
            <p className="text-xs text-slate-500">
              {isGuru
                ? 'Kelola kelas, materi, video, tugas bertahap & Quiz Game.'
                : 'Belajar Lebih Seru, Terukur, dan Interaktif.'}
            </p>
          </div>
        </div>

        {/* Pilihan Peran (Siswa / Guru) */}
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
          <button
            type="button"
            onClick={() => {
              setRole('siswa');
              setFeedback(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
              !isGuru
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            Siswa
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('guru');
              setFeedback(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
              isGuru
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpenCheck className="h-3.5 w-3.5" />
            Guru
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-4 rounded-xl border px-4 py-3 text-xs font-semibold ${
              feedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="hidden" name="role" value={role} />

          <div>
            <label
              htmlFor="fullName"
              className="mb-1 block text-xs font-bold text-slate-600"
            >
              Nama Lengkap {isGuru ? '& Gelar (Opsional)' : ''}
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="fullName"
                name="fullName"
                type="text"
                required
                placeholder={isGuru ? 'Contoh: Budi Santoso, S.Pd.' : 'Contoh: Aulia Rahma'}
                className={`w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 ${
                  isGuru
                    ? 'focus:border-indigo-500 focus:ring-indigo-500/20'
                    : 'focus:border-emerald-500 focus:ring-emerald-500/20'
                }`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-xs font-bold text-slate-600"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="email"
                name="email"
                type="email"
                required
                placeholder={isGuru ? 'nama@guru.sch.id' : 'nama@siswa.sch.id'}
                className={`w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 ${
                  isGuru
                    ? 'focus:border-indigo-500 focus:ring-indigo-500/20'
                    : 'focus:border-emerald-500 focus:ring-emerald-500/20'
                }`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-xs font-bold text-slate-600"
            >
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                placeholder="Minimal 6 karakter"
                className={`w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 ${
                  isGuru
                    ? 'focus:border-indigo-500 focus:ring-indigo-500/20'
                    : 'focus:border-emerald-500 focus:ring-emerald-500/20'
                }`}
              />
            </div>
          </div>

          {isGuru && requireTeacherCode && (
            <div>
              <label
                htmlFor="teacherCode"
                className="mb-1 block text-xs font-bold text-slate-600"
              >
                Kode Akses Guru
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="teacherCode"
                  name="teacherCode"
                  type="password"
                  required
                  placeholder="Masukkan kode akses pendaftaran guru"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          )}

          <Button
            type="submit"
            variant={isGuru ? 'primary' : 'student'}
            loading={isPending}
            className="w-full"
            size="lg"
          >
            {isGuru ? 'Buat Akun Guru' : 'Buat Akun Siswa'}
          </Button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
          <ShieldCheck
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              isGuru ? 'text-indigo-600' : 'text-emerald-600'
            }`}
          />
          <span>
            {isGuru
              ? 'Akun Guru memiliki akses Panel Kendali Guru untuk membuat kelas, mengelola materi, video, tugas bertahap, Quiz Game, dan menilai siswa.'
              : 'Akun Siswa dapat bergabung ke kelas dengan kode kelas, mengumpulkan EXP, membuka lencana, dan bermain Arena Quiz Game.'}
          </span>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          Sudah punya akun?{' '}
          <Link href="/login" className="font-bold text-indigo-600 hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
