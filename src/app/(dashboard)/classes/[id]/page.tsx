import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, ListChecks, PlayCircle, Users } from 'lucide-react';
import { formatDateID } from '@/lib/utils';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { Card } from '@/components/ui/Card';
import {
  ClassDetailActions,
  RemoveStudentButton,
} from '@/components/classes/ClassDetailActions';

export default async function ClassDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params;
  const { page: pageStr } = await searchParams;
  const page = Math.max(1, parseInt(pageStr || '1', 10) || 1);
  const pageSize = 10;

  const { supabase, profile } = await requireAuthenticatedProfile();
  const isGuru = profile.role === 'guru';

  const { data: cls } = await supabase
    .from('classes')
    .select('*, teacher:profiles!classes_teacher_id_fkey(id, full_name, email)')
    .eq('id', id)
    .single();

  if (!cls) {
    notFound();
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const [
    { data: members, count: totalMembers },
    { count: materialsCount },
    { count: videosCount },
    { count: assignmentsCount },
  ] = await Promise.all([
    supabase
      .from('class_members')
      .select(
        'id, joined_at, student:profiles!class_members_student_id_fkey(id, full_name, email, total_exp, current_level)',
        { count: 'exact' }
      )
      .eq('class_id', id)
      .order('joined_at', { ascending: false })
      .range(from, to),
    supabase.from('materials').select('id', { count: 'exact', head: true }).eq('class_id', id),
    supabase.from('videos').select('id', { count: 'exact', head: true }).eq('class_id', id),
    supabase.from('assignments').select('id', { count: 'exact', head: true }).eq('class_id', id),
  ]);

  const totalPages = Math.max(1, Math.ceil((totalMembers || 0) / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/classes"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Kelas
        </Link>
        {isGuru && cls.teacher_id === profile.id && (
          <ClassDetailActions classId={cls.id} code={cls.code} />
        )}
      </div>

      <div className={`rounded-3xl bg-gradient-to-r ${cls.color_gradient} p-6 text-white shadow-lg sm:p-8`}>
        <span className="inline-block rounded-full bg-black/25 px-3 py-1 font-mono text-xs font-bold">
          Kode Kelas: {cls.code}
        </span>
        <h1 className="mt-3 text-2xl font-black sm:text-3xl">{cls.name}</h1>
        <p className="mt-1 text-sm text-white/90">{cls.description}</p>
        <p className="mt-3 text-xs font-semibold text-white/80">
          Guru Pengampu: {cls.teacher?.full_name}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="flex items-center gap-3 p-4">
          <Users className="h-5 w-5 text-emerald-600" />
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-400">Anggota</p>
            <p className="text-xl font-black">{totalMembers || 0}</p>
          </div>
        </Card>
        <Link href={`/materials?classId=${cls.id}`}>
          <Card className="flex items-center gap-3 p-4 transition hover:border-indigo-400">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Materi</p>
              <p className="text-xl font-black">{materialsCount || 0}</p>
            </div>
          </Card>
        </Link>
        <Link href={`/videos?classId=${cls.id}`}>
          <Card className="flex items-center gap-3 p-4 transition hover:border-indigo-400">
            <PlayCircle className="h-5 w-5 text-rose-600" />
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Video</p>
              <p className="text-xl font-black">{videosCount || 0}</p>
            </div>
          </Card>
        </Link>
        <Link href={`/assignments?classId=${cls.id}`}>
          <Card className="flex items-center gap-3 p-4 transition hover:border-indigo-400">
            <ListChecks className="h-5 w-5 text-amber-600" />
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-400">Tugas</p>
              <p className="text-xl font-black">{assignmentsCount || 0}</p>
            </div>
          </Card>
        </Link>
      </div>

      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-extrabold text-slate-800">
            Daftar Siswa Terdaftar ({totalMembers || 0})
          </h2>
          {totalPages > 1 && (
            <div className="flex items-center gap-2 text-xs">
              {page > 1 && (
                <Link
                  href={`/classes/${id}?page=${page - 1}`}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-bold"
                >
                  Prev
                </Link>
              )}
              <span className="text-slate-500">
                Hal {page}/{totalPages}
              </span>
              {page < totalPages && (
                <Link
                  href={`/classes/${id}?page=${page + 1}`}
                  className="rounded-lg border border-slate-200 px-3 py-1 font-bold"
                >
                  Next
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 uppercase">
                <th className="py-2.5">Nama Siswa</th>
                <th className="py-2.5">Level &amp; EXP</th>
                <th className="py-2.5">Bergabung</th>
                {isGuru && cls.teacher_id === profile.id && (
                  <th className="py-2.5 text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(members || []).length === 0 ? (
                <tr>
                  <td
                    colSpan={isGuru && cls.teacher_id === profile.id ? 4 : 3}
                    className="py-6 text-center text-slate-400"
                  >
                    Belum ada siswa yang bergabung di kelas ini.
                  </td>
                </tr>
              ) : (
                (members || []).map((m: any) => (
                  <tr key={m.id}>
                    <td className="py-3 font-bold text-slate-800">
                      {m.student?.full_name}
                      <span className="block text-[11px] font-normal text-slate-400">
                        {m.student?.email}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700">
                        Lv.{m.student?.current_level} • {m.student?.total_exp} EXP
                      </span>
                    </td>
                    <td className="py-3 text-slate-500">{formatDateID(m.joined_at)}</td>
                    {isGuru && cls.teacher_id === profile.id && (
                      <td className="py-3 text-right">
                        <RemoveStudentButton
                          classId={cls.id}
                          studentId={m.student?.id}
                          studentName={m.student?.full_name || 'Siswa'}
                        />
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
