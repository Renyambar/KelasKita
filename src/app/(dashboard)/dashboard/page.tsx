import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Gamepad2,
  ListChecks,
  PlayCircle,
  School,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { getLevelInfo, MIN_PASS_SCORE } from '@/lib/constants/gamification';
import { formatDateID } from '@/lib/utils';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { Card } from '@/components/ui/Card';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const { classId } = await searchParams;
  const { supabase, profile } = await requireAuthenticatedProfile();
  const isGuru = profile.role === 'guru';
  const lvl = getLevelInfo(profile.total_exp);

  // Ambil daftar kelas yang dapat diakses user
  const { data: classes } = await supabase
    .from('classes')
    .select('id, name, code, teacher_id')
    .order('created_at', { ascending: false });

  const accessibleClassIds = (classes || []).map((c) => c.id);
  const filteredClassIds =
    classId && classId !== 'ALL' && accessibleClassIds.includes(classId)
      ? [classId]
      : accessibleClassIds;

  const safeClassIds = filteredClassIds.length > 0 ? filteredClassIds : ['00000000-0000-0000-0000-000000000000'];

  const [
    { count: materialsCount },
    { count: videosCount },
    { count: assignmentsCount },
    { data: latestVideos },
  ] = await Promise.all([
    supabase
      .from('materials')
      .select('id', { count: 'exact', head: true })
      .in('class_id', safeClassIds),
    supabase
      .from('videos')
      .select('id', { count: 'exact', head: true })
      .in('class_id', safeClassIds),
    supabase
      .from('assignments')
      .select('id', { count: 'exact', head: true })
      .in('class_id', safeClassIds),
    supabase
      .from('videos')
      .select('id, title, duration_seconds, exp_reward, gradient, class_id, classes(name)')
      .in('class_id', safeClassIds)
      .order('created_at', { ascending: false })
      .limit(3),
  ]);

  if (isGuru) {
    const [
      { count: studentsCount },
      { data: pendingAnswers },
      { data: recentSubmissions },
      { data: recentProgress },
    ] = await Promise.all([
      supabase
        .from('class_members')
        .select('student_id', { count: 'exact', head: true })
        .in('class_id', safeClassIds),
      supabase
        .from('assignment_answers')
        .select(
          'id, score, is_passed, updated_at, student:profiles!assignment_answers_student_id_fkey(full_name), question:assignment_questions!inner(question_order, question_type, assignment_id, assignment:assignments!inner(class_id))'
        )
        .in('question.assignment.class_id', safeClassIds)
        .lt('score', MIN_PASS_SCORE)
        .order('updated_at', { ascending: false })
        .limit(5),
      supabase
        .from('assignment_submissions')
        .select(
          'id, assignment_id, status, completed_all, updated_at, student:profiles!assignment_submissions_student_id_fkey(full_name), assignment:assignments!inner(title, class_id)'
        )
        .in('assignment.class_id', safeClassIds)
        .order('updated_at', { ascending: false })
        .limit(5),
      supabase
        .from('video_progress')
        .select(
          'id, progress_percent, is_completed, last_watched_at, student:profiles!video_progress_student_id_fkey(full_name), video:videos!inner(title, class_id)'
        )
        .in('video.class_id', safeClassIds)
        .order('last_watched_at', { ascending: false })
        .limit(5),
    ]);

    // Hitung grafik aktivitas 7 hari terakhir dari data submission + video
    const dayCounts = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('id-ID', { weekday: 'short' });
      const subHits = (recentSubmissions || []).filter((s) =>
        s.updated_at?.startsWith(key)
      ).length;
      const vidHits = (recentProgress || []).filter((v) =>
        v.last_watched_at?.startsWith(key)
      ).length;
      return { label, count: subHits + vidHits };
    });
    const maxDay = Math.max(1, ...dayCounts.map((d) => d.count));

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-6 rounded-3xl bg-gradient-to-r from-indigo-700 via-blue-700 to-violet-700 p-6 text-white shadow-lg sm:p-8 md:flex-row md:items-center">
          <div>
            <span className="mb-2 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
              Panel Kendali Guru
            </span>
            <h1 className="text-2xl font-black sm:text-3xl">
              Halo, {profile.full_name}!
            </h1>
            <p className="mt-1 max-w-xl text-sm text-white/85">
              Pantau progres Tugas Bertahap (minimal {MIN_PASS_SCORE}), tontonan Video
              Pembelajaran, dan kelola kelas serta Arena Quiz Game Anda.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/videos"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow transition hover:scale-105"
            >
              <PlayCircle className="h-4 w-4 text-rose-600" /> Kelola Video
            </Link>
            <Link
              href="/assignments"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/25"
            >
              <ListChecks className="h-4 w-4" /> Periksa Tugas
            </Link>
            <Link
              href="/quiz"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow transition hover:bg-amber-300"
            >
              <Gamepad2 className="h-4 w-4" /> Quiz Game
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Card className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <School className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Kelas</p>
              <p className="text-2xl font-black text-slate-800">{classes?.length || 0}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Siswa</p>
              <p className="text-2xl font-black text-slate-800">{studentsCount || 0}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Materi</p>
              <p className="text-2xl font-black text-slate-800">{materialsCount || 0}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <ListChecks className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Tugas</p>
              <p className="text-2xl font-black text-slate-800">{assignmentsCount || 0}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <PlayCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Video</p>
              <p className="text-2xl font-black text-slate-800">{videosCount || 0}</p>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-extrabold text-slate-800">
                <ClipboardCheck className="h-5 w-5 text-indigo-600" />
                Tugas yang Perlu Diperiksa / Revisi
              </h2>
              <Link href="/assignments" className="text-xs font-bold text-indigo-600 hover:underline">
                Lihat Semua
              </Link>
            </div>
            <div className="space-y-2.5">
              {(pendingAnswers || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Belum ada jawaban yang memerlukan peninjauan manual.
                </p>
              ) : (
                (pendingAnswers || []).map((ans: any) => (
                  <Link
                    key={ans.id}
                    href={`/assignments/${ans.question?.assignment_id}`}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs transition hover:bg-indigo-50"
                  >
                    <div>
                      <p className="font-bold text-slate-800">
                        {ans.student?.full_name || 'Siswa'} — Soal #
                        {ans.question?.question_order || 1} ({ans.question?.question_type})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateID(ans.updated_at)}
                      </p>
                    </div>
                    <span className="rounded-full bg-rose-100 px-2.5 py-1 font-extrabold text-rose-700">
                      Nilai: {ans.score}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 font-extrabold text-slate-800">
              Grafik Aktivitas Belajar Mingguan
            </h2>
            <div className="flex h-44 items-end justify-between gap-2 pt-4">
              {dayCounts.map((day) => (
                <div key={day.label} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] font-bold text-indigo-600">
                    {day.count}
                  </span>
                  <div className="flex h-28 w-full items-end rounded-xl bg-slate-100 p-1">
                    <div
                      className="w-full rounded-lg bg-gradient-to-t from-indigo-600 to-violet-500 transition-all"
                      style={{
                        height: `${Math.max(10, Math.round((day.count / maxDay) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">{day.label}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-extrabold text-slate-800">Aktivitas Terbaru Siswa</h2>
            <Link href="/leaderboard" className="text-xs font-bold text-indigo-600 hover:underline">
              Lihat Leaderboard
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(recentSubmissions || []).map((s: any) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-800">
                    {s.student?.full_name} — {s.assignment?.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatDateID(s.updated_at)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-extrabold ${
                    s.completed_all
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {s.completed_all ? 'Tuntas 100%' : 'Berjalan'}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  // Dashboard Siswa
  const [
    { count: completedMaterialsCount },
    { data: videoProgs },
    { data: submissions },
    { data: answers },
    { data: userBadges },
    { data: expHistory },
  ] = await Promise.all([
    supabase
      .from('material_completions')
      .select('id, material:materials!inner(class_id)', { count: 'exact', head: true })
      .eq('student_id', profile.id)
      .in('material.class_id', safeClassIds),
    supabase
      .from('video_progress')
      .select('progress_percent, is_completed, video:videos!inner(class_id)')
      .eq('student_id', profile.id)
      .in('video.class_id', safeClassIds),
    supabase
      .from('assignment_submissions')
      .select('assignment_id, completed_all, assignment:assignments!inner(class_id)')
      .eq('student_id', profile.id)
      .in('assignment.class_id', safeClassIds),
    supabase
      .from('assignment_answers')
      .select('score, submission:assignment_submissions!inner(assignment:assignments!inner(class_id))')
      .eq('student_id', profile.id)
      .in('submission.assignment.class_id', safeClassIds),
    supabase
      .from('user_badges')
      .select('id, badge:badges(name)')
      .eq('user_id', profile.id),
    supabase
      .from('exp_transactions')
      .select('id, amount, reason, created_at')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const completedAsgCount = (submissions || []).filter((s) => s.completed_all).length;
  const pendingAsgCount = Math.max(0, (assignmentsCount || 0) - completedAsgCount);
  const avgVideoPercent =
    videoProgs && videoProgs.length > 0
      ? Math.round(
          videoProgs.reduce((acc, v) => acc + v.progress_percent, 0) / videoProgs.length
        )
      : 0;
  const avgAssignmentScore =
    answers && answers.length > 0
      ? Math.round(answers.reduce((acc, a) => acc + a.score, 0) / answers.length)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-6 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 p-6 text-white shadow-lg sm:p-8 md:flex-row md:items-center">
        <div>
          <span className="mb-2 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
            Level {lvl.current.level} • {lvl.current.title}
          </span>
          <h1 className="text-2xl font-black sm:text-3xl">
            Halo, {profile.full_name}!
          </h1>
          <p className="mt-1 max-w-xl text-sm text-white/90">
            {lvl.next
              ? `Butuh ${lvl.next.minExp - lvl.exp} EXP lagi untuk naik ke Level ${lvl.next.level} (${lvl.next.title})!`
              : 'Kamu telah mencapai Level Tertinggi di KelasKita!'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/videos"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow transition hover:scale-105"
          >
            <PlayCircle className="h-4 w-4 text-rose-600" /> Video Belajar
          </Link>
          <Link
            href="/assignments"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/25"
          >
            <ListChecks className="h-4 w-4" /> Tugas Bertahap
          </Link>
          <Link
            href="/quiz"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow transition hover:bg-amber-300"
          >
            <Gamepad2 className="h-4 w-4" /> Quiz Game
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
            <School className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Kelas Diikuti</p>
            <p className="text-2xl font-black text-slate-800">{classes?.length || 0}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Materi Selesai</p>
            <p className="text-2xl font-black text-slate-800">
              {completedMaterialsCount || 0}/{materialsCount || 0}
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <ListChecks className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Tugas Belum Selesai
            </p>
            <p className="text-2xl font-black text-slate-800">{pendingAsgCount}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Rata-rata Nilai / Video
            </p>
            <p className="text-2xl font-black text-slate-800">
              {avgAssignmentScore} <span className="text-xs font-bold text-slate-400">({avgVideoPercent}%)</span>
            </p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-extrabold text-slate-800">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              Rekomendasi Aktivitas Belajar
            </h2>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              {userBadges?.length || 0} Lencana Terbuka
            </span>
          </div>
          <div className="space-y-3">
            {pendingAsgCount > 0 && (
              <Link
                href="/assignments"
                className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs transition hover:bg-indigo-100/70"
              >
                <div>
                  <p className="font-extrabold text-indigo-900">
                    Selesaikan {pendingAsgCount} Tugas Bertahap
                  </p>
                  <p className="text-indigo-700">
                    Raih nilai minimal {MIN_PASS_SCORE} per soal untuk klaim bonus EXP.
                  </p>
                </div>
                <span className="rounded-lg bg-indigo-600 px-3 py-1.5 font-extrabold text-white">
                  Kerjakan
                </span>
              </Link>
            )}
            {(latestVideos || []).map((v: any) => (
              <Link
                key={v.id}
                href={`/videos/${v.id}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-xs transition hover:border-emerald-400 hover:bg-emerald-50/40"
              >
                <div>
                  <p className="font-extrabold text-slate-800">{v.title}</p>
                  <p className="text-slate-500">{v.classes?.name || 'Kelas'}</p>
                </div>
                <span className="rounded-lg bg-amber-100 px-2.5 py-1 font-extrabold text-amber-800">
                  +{v.exp_reward} EXP
                </span>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-extrabold text-slate-800">Riwayat Aktivitas &amp; EXP</h2>
            <Link href="/profile" className="text-xs font-bold text-indigo-600 hover:underline">
              Profil Lengkap
            </Link>
          </div>
          <div className="space-y-2.5">
            {(expHistory || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Belum ada riwayat EXP. Mulai pelajari materi atau mainkan Quiz Game!
              </p>
            ) : (
              (expHistory || []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-800">{item.reason}</p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateID(item.created_at)}
                    </p>
                  </div>
                  <span className="rounded-lg bg-emerald-100 px-2.5 py-1 font-extrabold text-emerald-700">
                    +{item.amount} EXP
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
