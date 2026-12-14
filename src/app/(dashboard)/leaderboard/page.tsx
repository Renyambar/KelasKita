import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { getLevelInfo } from '@/lib/constants/gamification';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/States';

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; page?: string }>;
}) {
  const { classId, page: pageStr } = await searchParams;
  const page = Math.max(1, parseInt(pageStr || '1', 10) || 1);
  const pageSize = 15;

  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: classes } = await supabase
    .from('classes')
    .select('id, name')
    .order('name', { ascending: true });

  const targetClassIds =
    classId && classId !== 'ALL'
      ? [classId]
      : (classes || []).map((c) => c.id);

  let students: {
    id: string;
    full_name: string;
    total_exp: number;
    current_level: number;
    max_streak: number;
  }[] = [];

  if (targetClassIds.length > 0) {
    const { data: memberRows } = await supabase
      .from('class_members')
      .select(
        'student:profiles!class_members_student_id_fkey(id, full_name, total_exp, current_level, max_streak)'
      )
      .in('class_id', targetClassIds);

    const uniqueMap = new Map<string, (typeof students)[number]>();
    (memberRows || []).forEach((row: any) => {
      if (row.student && !uniqueMap.has(row.student.id)) {
        uniqueMap.set(row.student.id, row.student);
      }
    });

    students = Array.from(uniqueMap.values()).sort(
      (a, b) => b.total_exp - a.total_exp
    );
  }

  const totalPages = Math.max(1, Math.ceil(students.length / pageSize));
  const paged = students.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-800">
            Leaderboard Peringkat Kelas
          </h1>
          <p className="text-xs text-slate-500">
            Peringkat siswa berdasarkan akumulasi EXP terverifikasi dari materi, video,
            tugas bertahap, dan Quiz Game.
          </p>
        </div>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" />}
          title="Belum Ada Data Peringkat"
          description="Peringkat akan muncul setelah ada siswa yang terdaftar di kelas."
        />
      ) : (
        <Card className="p-6">
          <div className="space-y-2.5">
            {paged.map((s, idx) => {
              const rank = (page - 1) * pageSize + idx + 1;
              const lvl = getLevelInfo(s.total_exp);
              const isMe = s.id === profile.id;
              return (
                <div
                  key={s.id}
                  className={`flex items-center justify-between rounded-xl p-3.5 ${
                    isMe
                      ? 'border border-emerald-200 bg-emerald-50'
                      : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black ${
                        rank === 1
                          ? 'bg-amber-400 text-slate-900'
                          : rank === 2
                          ? 'bg-slate-300 text-slate-800'
                          : rank === 3
                          ? 'bg-orange-300 text-slate-900'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-800">
                        {s.full_name} {isMe && '(Saya)'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Level {lvl.current.level} • {lvl.current.title} • Max Streak{' '}
                        {s.max_streak}x
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-indigo-100 px-3.5 py-1 text-xs font-black text-indigo-800">
                    {s.total_exp} EXP
                  </span>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex justify-end gap-2 text-xs">
              {page > 1 && (
                <Link
                  href={`/leaderboard?page=${page - 1}${classId ? `&classId=${classId}` : ''}`}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold"
                >
                  Sebelumnya
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/leaderboard?page=${page + 1}${classId ? `&classId=${classId}` : ''}`}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold"
                >
                  Berikutnya
                </Link>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
