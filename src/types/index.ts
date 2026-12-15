export type UserRole = 'guru' | 'siswa';

export type QuestionType = 'mcq' | 'short' | 'essay';

export type VideoSourceType = 'youtube' | 'video' | 'interactive';

export type QuizRank = 'S' | 'A' | 'B' | 'C';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url: string | null;
  total_exp: number;
  current_level: number;
  max_streak: number;
  created_at: string;
  updated_at: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  code: string;
  description: string;
  color_gradient: string;
  teacher_id: string;
  created_at: string;
  updated_at: string;
  teacher?: Pick<Profile, 'id' | 'full_name' | 'email'>;
  member_count?: number;
}

export interface MaterialAttachment {
  id: string;
  material_id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  created_at: string;
}

export interface Material {
  id: string;
  class_id: string;
  title: string;
  category: string;
  content: string;
  exp_reward: number;
  created_by: string;
  created_at: string;
  updated_at: string;
  classes?: Pick<ClassRoom, 'id' | 'name' | 'code'>;
  creator?: Pick<Profile, 'id' | 'full_name'>;
  attachments?: MaterialAttachment[];
  is_completed?: boolean;
}

export interface VideoChapter {
  timeSec: number;
  label: string;
  slideTitle?: string;
  slidePoints?: string[];
  subtitle?: string;
}

export interface Video {
  id: string;
  class_id: string;
  title: string;
  category: string;
  description: string;
  source_type: VideoSourceType;
  source_url: string;
  duration_seconds: number;
  exp_reward: number;
  gradient: string;
  chapters: VideoChapter[];
  created_by: string;
  created_at: string;
  updated_at: string;
  classes?: Pick<ClassRoom, 'id' | 'name' | 'code'>;
  creator?: Pick<Profile, 'id' | 'full_name'>;
}

export interface VideoProgress {
  id: string;
  video_id: string;
  student_id: string;
  watched_seconds: number;
  progress_percent: number;
  is_completed: boolean;
  exp_claimed: boolean;
  last_watched_at: string;
  completed_at: string | null;
}

export interface VideoNote {
  id: string;
  video_id: string;
  student_id: string;
  timestamp_seconds: number;
  note_text: string;
  created_at: string;
}

export interface VideoComment {
  id: string;
  video_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author?: Pick<Profile, 'id' | 'full_name' | 'role'>;
}

export interface Assignment {
  id: string;
  class_id: string;
  title: string;
  description: string;
  due_date: string | null;
  assignment_type?: 'quiz' | 'task';
  exp_reward?: number;
  passing_score: number;
  exp_per_question: number;
  completion_bonus_exp: number;
  created_by: string;
  created_at: string;
  updated_at: string;
  classes?: Pick<ClassRoom, 'id' | 'name' | 'code'>;
  creator?: Pick<Profile, 'id' | 'full_name'>;
}

export interface AssignmentQuestionPublic {
  id: string;
  assignment_id: string;
  question_order: number;
  question_type: QuestionType;
  prompt: string;
  options: string[];
  hint: string;
}

export interface AssignmentQuestionTeacher extends AssignmentQuestionPublic {
  correct_answer: string;
  grading_keywords: string[];
}

export interface AssignmentSubmission {
  id: string;
  assignment_id: string;
  student_id: string;
  status: 'in_progress' | 'completed';
  completed_all: boolean;
  bonus_claimed: boolean;
  highest_unlocked_order: number;
  video_url?: string;
  student_note?: string;
  score?: number | null;
  feedback?: string;
  graded_by?: string | null;
  graded_at?: string | null;
  exp_claimed?: boolean;
  submitted_at: string | null;
  updated_at: string;
}

export interface AssignmentComment {
  id: string;
  submission_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author?: Pick<Profile, 'id' | 'full_name' | 'role'>;
}

export interface AssignmentAnswer {
  id: string;
  submission_id: string;
  question_id: string;
  student_id: string;
  answer_text: string;
  score: number;
  is_passed: boolean;
  attempts_count: number;
  exp_claimed: boolean;
  feedback: string;
  graded_by: string | null;
  graded_at: string | null;
}

export interface QuizGame {
  id: string;
  class_id: string;
  title: string;
  category: string;
  difficulty: 'Mudah' | 'Menengah' | 'Sulit' | 'Kustom';
  time_per_question: number;
  exp_reward: number;
  gradient: string;
  created_by: string;
  created_at: string;
  classes?: Pick<ClassRoom, 'id' | 'name'>;
}

export interface QuizQuestionPublic {
  id: string;
  game_id: string;
  question_order: number;
  prompt: string;
  options: string[];
  hint: string;
}

export interface QuizAttempt {
  id: string;
  game_id: string;
  student_id: string;
  status: 'in_progress' | 'finished';
  lives_remaining: number;
  current_streak: number;
  max_streak: number;
  score: number;
  accuracy: number;
  rank: QuizRank | null;
  powerups_used: {
    fifty: boolean;
    extraTime: boolean;
    hint: boolean;
  };
  exp_awarded: number;
  started_at: string;
  finished_at: string | null;
  student?: Pick<Profile, 'id' | 'full_name'>;
  game?: Pick<QuizGame, 'id' | 'title'>;
}

export interface ForumPost {
  id: string;
  class_id: string;
  author_id: string;
  title: string;
  content: string;
  is_pinned: boolean;
  is_announcement: boolean;
  created_at: string;
  updated_at: string;
  classes?: Pick<ClassRoom, 'id' | 'name'>;
  author?: Pick<Profile, 'id' | 'full_name' | 'role'>;
  replies?: ForumReply[];
}

export interface ForumReply {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author?: Pick<Profile, 'id' | 'full_name' | 'role'>;
}

export interface ExpTransaction {
  id: string;
  user_id: string;
  amount: number;
  reason: string;
  source_type: string;
  source_id: string | null;
  idempotency_key: string;
  created_at: string;
}

export interface Badge {
  id: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  color_class: string;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_id: string;
  earned_at: string;
  badge?: Badge;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  link_url: string;
  is_read: boolean;
  created_at: string;
}
