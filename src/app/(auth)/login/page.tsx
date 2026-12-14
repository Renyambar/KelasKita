'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  PlayCircle,
  ListChecks,
  Gamepad2,
  Trophy,
  Lock,
  Mail,
} from 'lucide-react';
import { loginAction } from '@/services/auth.actions';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';

export default function LoginPage() {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await loginAction(formData);
      if (res && !res.success) {
        setErrorMsg(res.message);
        showToast(res.message, 'error');
      }
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-900 via-slate-900 to-emerald-900 p-4">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-2">
        <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-700 p-8 text-white sm:p-10">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold backdrop-blur">
              <GraduationCap className="h-4 w-4" /> KelasKita LMS Interaktif
            </div>
            <h1 className="text-3xl font-black leading-tight sm:text-4xl">
              Belajar Lebih Seru, Terukur, dan Interaktif.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-indigo-100">
              Masuk dengan akun guru atau siswa Anda untuk mengakses materi kelas, video
              pembelajaran, tugas bertahap, dan Arena Quiz Game.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 text-xs font-semibold text-indigo-100">
            <div className="flex items-center gap-2.5">
              <PlayCircle className="h-4 w-4 text-amber-300" />
              Video Pembelajaran &amp; Catatan Timestamp
            </div>
            <div className="flex items-center gap-2.5">
              <ListChecks className="h-4 w-4 text-amber-300" />
              Tugas Bertahap (Minimal Nilai 85 per Soal)
            </div>
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="h-4 w-4 text-amber-300" />
              Arena Quiz Game dengan Power-Up &amp; Streak
            </div>
            <div className="flex items-center gap-2.5">
              <Trophy className="h-4 w-4 text-amber-300" />
              Sistem EXP, Level Up &amp; Leaderboard Kelas
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center p-8 sm:p-10">
          <div className="mb-6">
            <h2 className="text-2xl font-black text-slate-800">Masuk ke Akun Guru &amp; Siswa</h2>
            <p className="mt-1 text-xs text-slate-500">
              Belum punya akun?{' '}
              <Link href="/register?role=siswa" className="font-bold text-emerald-600 hover:underline">
                Daftar Siswa
              </Link>{' '}
              atau{' '}
              <Link href="/register?role=guru" className="font-bold text-indigo-600 hover:underline">
                Daftar Guru
              </Link>
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
                  placeholder="nama@sekolah.sch.id"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-slate-600"
                >
                  Kata Sandi
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  Lupa password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <Button type="submit" loading={isPending} className="w-full" size="lg">
              Masuk ke KelasKita
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
            <span>
              <strong className="text-slate-700">Akun Guru &amp; Siswa:</strong> Masuk dengan email
              terdaftar Anda untuk diarahkan otomatis ke dashboard sesuai peran.
            </span>
            <Link
              href="/register?role=guru"
              className="font-bold text-indigo-600 hover:underline"
            >
              Daftar sebagai Guru →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
