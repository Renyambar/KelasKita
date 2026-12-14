import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  GraduationCap,
  PlayCircle,
  ListChecks,
  Gamepad2,
  Trophy,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { getOptionalProfile } from '@/services/auth-helper';

export default async function HomePage() {
  const { profile } = await getOptionalProfile();
  if (profile) {
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-slate-900 to-emerald-950 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-black tracking-tight">KelasKita</span>
            <span className="block text-[11px] font-semibold text-indigo-200">
              LMS Interaktif
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-xs font-bold text-white/90 transition hover:bg-white/10 sm:text-sm"
          >
            Masuk
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md transition hover:bg-emerald-400 sm:text-sm"
          >
            Daftar Akun
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-10 sm:pt-16">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-indigo-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Belajar Lebih Seru, Terukur, dan Interaktif.
            </span>
            <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl">
              Platform Pembelajaran Modern untuk Guru &amp; Siswa.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Kelola kelas, bagikan materi terstruktur, pantau progres video pembelajaran,
              terapkan tugas bertahap dengan standar kelulusan 85, dan hidupkan kelas
              lewat Arena Quiz Game serta sistem EXP &amp; Leaderboard.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-indigo-500"
              >
                Masuk ke KelasKita <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register?role=siswa"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-white/15"
              >
                Daftar Siswa
              </Link>
              <Link
                href="/register?role=guru"
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-300/30 bg-indigo-500/20 px-6 py-3 text-sm font-extrabold text-indigo-100 transition hover:bg-indigo-500/30"
              >
                Daftar Guru
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                <PlayCircle className="h-5 w-5" />
              </div>
              <h3 className="font-extrabold">Video Pembelajaran</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Chapter timestamp, catatan pribadi siswa, tanya jawab, dan monitoring
                tontonan real-time untuk guru.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <ListChecks className="h-5 w-5" />
              </div>
              <h3 className="font-extrabold">Tugas Bertahap (≥ 85)</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Validasi soal berurutan di server dengan standar kelulusan minimal 85,
                umpan balik instan, dan koreksi manual guru.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <Gamepad2 className="h-5 w-5" />
              </div>
              <h3 className="font-extrabold">Arena Quiz Game</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Timer per soal, 3 nyawa, streak combo, power-up 50:50, +10 detik, petunjuk,
                dan perhitungan skor aman di server.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                <Trophy className="h-5 w-5" />
              </div>
              <h3 className="font-extrabold">EXP, Level &amp; Badge</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Transaksi EXP idempoten, 5 tingkatan level, 6 lencana pencapaian, dan
                leaderboard per kelas.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
