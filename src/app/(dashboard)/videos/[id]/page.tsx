import { notFound } from 'next/navigation';
import { requireAuthenticatedProfile } from '@/services/auth-helper';
import { VideoPlayerClient } from '@/components/videos/VideoPlayerClient';
import type { Video, VideoComment, VideoNote, VideoProgress } from '@/types';

export default async function VideoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireAuthenticatedProfile();

  const { data: video } = await supabase
    .from('videos')
    .select('*, classes(id, name, code), creator:profiles!videos_created_by_fkey(id, full_name)')
    .eq('id', id)
    .single();

  if (!video) {
    notFound();
  }

  let signedVideoUrl: string | null = null;
  if (video.source_type === 'video' && video.source_url?.startsWith('storage://')) {
    const filePath = video.source_url.replace('storage://', '');
    const { data: signed } = await supabase.storage
      .from('video-files')
      .createSignedUrl(filePath, 3600);
    signedVideoUrl = signed?.signedUrl ?? null;
  }

  const [{ data: prog }, { data: notes }, { data: comments }] = await Promise.all([
    profile.role === 'siswa'
      ? supabase
          .from('video_progress')
          .select('*')
          .eq('video_id', id)
          .eq('student_id', profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('video_notes')
      .select('*')
      .eq('video_id', id)
      .eq('student_id', profile.id)
      .order('timestamp_seconds', { ascending: true }),
    supabase
      .from('video_comments')
      .select('*, author:profiles!video_comments_author_id_fkey(id, full_name, role)')
      .eq('video_id', id)
      .order('created_at', { ascending: true }),
  ]);

  return (
    <VideoPlayerClient
      role={profile.role}
      video={video as Video}
      signedVideoUrl={signedVideoUrl}
      initialProgress={(prog as VideoProgress) ?? null}
      notes={(notes || []) as VideoNote[]}
      comments={(comments || []) as VideoComment[]}
    />
  );
}
