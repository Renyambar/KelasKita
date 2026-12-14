import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { VideosClient } from '@/components/videos/VideosClient';
import type { Video, VideoProgress } from '@/types';

export default async function VideosPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const { classId } = await searchParams;
  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: classes } = await supabase
    .from('classes')
    .select('id, name')
    .order('name', { ascending: true });

  let videoQuery = supabase
    .from('videos')
    .select('*, classes(id, name, code), creator:profiles!videos_created_by_fkey(id, full_name)')
    .order('created_at', { ascending: false });

  if (classId && classId !== 'ALL') {
    videoQuery = videoQuery.eq('class_id', classId);
  }

  const [{ data: videos }, { data: progressRows }, { data: memberRows }] = await Promise.all([
    videoQuery,
    supabase
      .from('video_progress')
      .select('*, student:profiles!video_progress_student_id_fkey(full_name)'),
    profile.role === 'guru'
      ? supabase
          .from('class_members')
          .select('class_id, student_id, student:profiles!class_members_student_id_fkey(full_name)')
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const myProgress = (progressRows || []).filter(
    (p: any) => p.student_id === profile.id
  ) as VideoProgress[];

  const progressByVideoStudent = new Map<string, any>();
  (progressRows || []).forEach((p: any) => {
    progressByVideoStudent.set(`${p.video_id}:${p.student_id}`, p);
  });

  const monitoringRows: {
    videoId: string;
    studentId: string;
    studentName: string;
    percent: number;
    completed: boolean;
    updatedAt: string | null;
  }[] = [];

  if (profile.role === 'guru') {
    for (const vid of videos || []) {
      const classStudents = (memberRows || []).filter((m: any) => m.class_id === vid.class_id);
      for (const member of classStudents) {
        const prog = progressByVideoStudent.get(`${vid.id}:${member.student_id}`);
        monitoringRows.push({
          videoId: vid.id,
          studentId: member.student_id,
          studentName: member.student?.full_name || 'Siswa',
          percent: prog?.progress_percent || 0,
          completed: !!prog?.is_completed,
          updatedAt: prog?.last_watched_at || null,
        });
      }
    }
  }

  return (
    <VideosClient
      role={profile.role}
      classes={classes || []}
      videos={(videos || []) as Video[]}
      myProgress={myProgress}
      monitoringRows={monitoringRows}
    />
  );
}
