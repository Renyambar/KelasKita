import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter.'),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100),
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  password: z
    .string()
    .min(6, 'Kata sandi minimal 6 karakter.')
    .max(72, 'Kata sandi maksimal 72 karakter.'),
  role: z.enum(['siswa', 'guru']).default('siswa'),
  teacherCode: z.string().trim().optional().default(''),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(6, 'Kata sandi baru minimal 6 karakter.').max(72),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak cocok.',
    path: ['confirmPassword'],
  });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Kata sandi saat ini wajib diisi.'),
    newPassword: z
      .string()
      .min(6, 'Kata sandi baru minimal 6 karakter.')
      .max(72, 'Kata sandi baru maksimal 72 karakter.'),
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Konfirmasi kata sandi baru tidak cocok.',
    path: ['confirmNewPassword'],
  });

export const classCreateSchema = z.object({
  name: z.string().trim().min(2, 'Nama kelas minimal 2 karakter.').max(100),
  description: z.string().trim().max(500).default(''),
});

export const classUpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2, 'Nama kelas minimal 2 karakter.').max(100),
  description: z.string().trim().max(500).default(''),
});

export const joinClassSchema = z.object({
  code: z.string().trim().min(3, 'Masukkan kode kelas yang valid.').max(20),
});

export const materialSchema = z.object({
  classId: z.string().uuid('Pilih kelas terlebih dahulu.'),
  title: z.string().trim().min(3, 'Judul materi minimal 3 karakter.').max(150),
  category: z.string().trim().min(1).max(60).default('Materi'),
  content: z.string().trim().min(10, 'Konten materi minimal 10 karakter.'),
  expReward: z.coerce.number().int().min(0).max(200).default(20),
});

export const videoChapterSchema = z.object({
  timeSec: z.coerce.number().int().min(0),
  label: z.string().trim().min(1),
  slideTitle: z.string().optional(),
  slidePoints: z.array(z.string()).optional(),
  subtitle: z.string().optional(),
});

export const videoSchema = z.object({
  classId: z.string().uuid('Pilih kelas terlebih dahulu.'),
  title: z.string().trim().min(3, 'Judul video minimal 3 karakter.').max(150),
  category: z.string().trim().min(1).max(60).default('Video'),
  description: z.string().trim().max(600).default(''),
  sourceType: z.enum(['youtube', 'video', 'interactive']),
  sourceUrl: z.string().trim().default(''),
  durationSeconds: z.coerce.number().int().min(15).max(36000).default(60),
  expReward: z.coerce.number().int().min(5).max(200).default(25),
  chapters: z.array(videoChapterSchema).default([]),
});

export const assignmentQuestionInputSchema = z.object({
  id: z.string().uuid().optional(),
  questionType: z.enum(['mcq', 'short', 'essay']),
  prompt: z.string().trim().min(3, 'Pertanyaan minimal 3 karakter.'),
  options: z.array(z.string().trim()).default([]),
  correctAnswer: z.string().trim().default(''),
  gradingKeywords: z.array(z.string().trim()).default([]),
  hint: z.string().trim().default(''),
});

export const assignmentCreateSchema = z.object({
  classId: z.string().uuid('Pilih kelas terlebih dahulu.'),
  title: z.string().trim().min(3, 'Judul tugas minimal 3 karakter.').max(150),
  description: z.string().trim().max(1000).default(''),
  dueDate: z.string().nullable().optional(),
  passingScore: z.coerce.number().int().min(50).max(100).default(85),
  expPerQuestion: z.coerce.number().int().min(5).max(100).default(20),
  completionBonusExp: z.coerce.number().int().min(0).max(200).default(30),
  questions: z.array(assignmentQuestionInputSchema).min(1, 'Minimal 1 soal wajib ditambahkan.'),
});

export const assignmentUpdateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(3, 'Judul quiz minimal 3 karakter.').max(150),
  description: z.string().trim().max(1000).default(''),
  dueDate: z.string().nullable().optional(),
  expPerQuestion: z.coerce.number().int().min(5).max(100).default(20),
  completionBonusExp: z.coerce.number().int().min(0).max(200).default(30),
  questions: z.array(assignmentQuestionInputSchema).min(1, 'Minimal 1 soal wajib ada.'),
});

export const submitAssignmentAnswerSchema = z.object({
  assignmentId: z.string().uuid(),
  questionId: z.string().uuid(),
  answerText: z.string().trim().min(1, 'Jawaban tidak boleh kosong.').max(5000),
});

export const manualGradeSchema = z.object({
  answerId: z.string().uuid(),
  score: z.coerce.number().int().min(0).max(100),
  feedback: z.string().trim().max(1000).default(''),
});

export const textAssignmentCreateSchema = z.object({
  classId: z.string().uuid('Pilih kelas terlebih dahulu.'),
  title: z.string().trim().min(3, 'Judul tugas minimal 3 karakter.').max(150),
  description: z.string().trim().min(5, 'Instruksi tugas minimal 5 karakter.').max(5000),
  dueDate: z.string().nullable().optional(),
  expReward: z.coerce.number().int().min(0).max(300).default(30),
});

export const textAssignmentUpdateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(3, 'Judul tugas minimal 3 karakter.').max(150),
  description: z.string().trim().min(5, 'Instruksi tugas minimal 5 karakter.').max(5000),
  dueDate: z.string().nullable().optional(),
  expReward: z.coerce.number().int().min(0).max(300).default(30),
});

export const submitVideoAssignmentSchema = z.object({
  assignmentId: z.string().uuid(),
  videoUrl: z
    .string()
    .trim()
    .url('Masukkan tautan video yang valid (awali dengan https://...).')
    .max(1000),
  studentNote: z.string().trim().max(2000).default(''),
});

export const gradeTextSubmissionSchema = z.object({
  submissionId: z.string().uuid(),
  score: z.coerce.number().int().min(0).max(100),
  feedback: z.string().trim().max(1000).default(''),
});

export const assignmentCommentSchema = z.object({
  submissionId: z.string().uuid(),
  content: z.string().trim().min(1, 'Komentar tidak boleh kosong.').max(2000),
});

export const quizQuestionInputSchema = z.object({
  id: z.string().uuid().optional(),
  prompt: z.string().trim().min(3),
  options: z.array(z.string().trim().min(1)).min(2).max(6),
  correctOptionIndex: z.coerce.number().int().min(0),
  hint: z.string().trim().default(''),
});

export const quizGameCreateSchema = z.object({
  classId: z.string().uuid('Pilih kelas terlebih dahulu.'),
  title: z.string().trim().min(3, 'Judul Quiz Game minimal 3 karakter.').max(150),
  category: z.string().trim().min(1).max(60).default('Umum'),
  difficulty: z.enum(['Mudah', 'Menengah', 'Sulit', 'Kustom']).default('Menengah'),
  timePerQuestion: z.coerce.number().int().min(5).max(120).default(20),
  expReward: z.coerce.number().int().min(5).max(200).default(35),
  questions: z.array(quizQuestionInputSchema).min(1, 'Minimal 1 soal quiz wajib ditambahkan.'),
});

export const quizGameUpdateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(3, 'Judul Quiz Game minimal 3 karakter.').max(150),
  category: z.string().trim().min(1).max(60).default('Umum'),
  difficulty: z.enum(['Mudah', 'Menengah', 'Sulit', 'Kustom']).default('Menengah'),
  timePerQuestion: z.coerce.number().int().min(5).max(120).default(20),
  expReward: z.coerce.number().int().min(5).max(200).default(35),
  questions: z.array(quizQuestionInputSchema).min(1, 'Minimal 1 soal quiz wajib ada.'),
});

export const forumPostSchema = z.object({
  classId: z.string().uuid('Pilih kelas terlebih dahulu.'),
  title: z.string().trim().min(3, 'Judul diskusi minimal 3 karakter.').max(180),
  content: z.string().trim().min(3, 'Isi postingan tidak boleh kosong.').max(5000),
  isAnnouncement: z.boolean().default(false),
});

export const forumReplySchema = z.object({
  postId: z.string().uuid(),
  content: z.string().trim().min(1, 'Balasan tidak boleh kosong.').max(3000),
});
