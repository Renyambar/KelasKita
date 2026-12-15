'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { gradeAssignmentQuestion } from '@/lib/utils/grading';
import {
  assignmentCommentSchema,
  assignmentCreateSchema,
  assignmentUpdateSchema,
  gradeTextSubmissionSchema,
  manualGradeSchema,
  submitAssignmentAnswerSchema,
  submitVideoAssignmentSchema,
  textAssignmentCreateSchema,
  textAssignmentUpdateSchema,
} from '@/lib/validations/schemas';
import { requireAuthenticatedProfile } from './auth-helper';
import { awardExpIdempotent, syncStudentBadges } from './gamification.service';
import { createNotification, notifyClassMembers } from './notification.service';

export async function createAssignmentAction(payload: unknown) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat membuat tugas.' };
  }

  const parsed = assignmentCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data tugas tidak valid.',
    };
  }

  const { data: cls } = await supabase
    .from('classes')
    .select('id, name')
    .eq('id', parsed.data.classId)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Kelas tidak ditemukan.' };
  }

  const { data: assignment, error: asgErr } = await supabase
    .from('assignments')
    .insert({
      class_id: parsed.data.classId,
      title: parsed.data.title,
      description:
        parsed.data.description ||
        `Quiz bertahap dengan syarat nilai minimal ${parsed.data.passingScore} per soal.`,
      due_date: parsed.data.dueDate || null,
      assignment_type: 'quiz',
      passing_score: parsed.data.passingScore,
      exp_per_question: parsed.data.expPerQuestion,
      completion_bonus_exp: parsed.data.completionBonusExp,
      created_by: profile.id,
    })
    .select()
    .single();

  if (asgErr || !assignment) {
    return { success: false, message: asgErr?.message || 'Gagal membuat tugas.' };
  }

  const questionRows = parsed.data.questions.map((q, idx) => ({
    assignment_id: assignment.id,
    question_order: idx + 1,
    question_type: q.questionType,
    prompt: q.prompt,
    options: q.options,
    correct_answer: q.correctAnswer,
    grading_keywords: q.gradingKeywords,
    hint: q.hint,
  }));

  const { error: qErr } = await supabase
    .from('assignment_questions')
    .insert(questionRows);

  if (qErr) {
    return { success: false, message: qErr.message };
  }

  await notifyClassMembers({
    classId: parsed.data.classId,
    excludeUserId: profile.id,
    type: 'assignment',
    title: `Quiz Bertahap Baru: ${parsed.data.title}`,
    message: `Kelas ${cls.name} • Syarat lulus nilai ≥ ${parsed.data.passingScore} per soal.`,
    linkUrl: `/quiz/practice/${assignment.id}`,
  });

  revalidatePath('/quiz');
  revalidatePath('/assignments');
  revalidatePath('/dashboard');
  return { success: true, message: `Quiz "${assignment.title}" berhasil dibuat!` };
}

export async function deleteAssignmentAction(assignmentId: string) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const { error } = await supabase
    .from('assignments')
    .delete()
    .eq('id', assignmentId)
    .eq('created_by', profile.id);

  if (error) return { success: false, message: error.message };
  revalidatePath('/assignments');
  revalidatePath('/quiz');
  return { success: true, message: 'Data berhasil dihapus.' };
}

/**
 * Guru membuat Tugas Teks (instruksi teks, pengumpulan link video oleh siswa + komentar).
 */
export async function createTextAssignmentAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat membuat tugas.' };
  }

  const rawDueDate = String(formData.get('dueDate') || '').trim();
  const parsed = textAssignmentCreateSchema.safeParse({
    classId: formData.get('classId'),
    title: formData.get('title'),
    description: formData.get('description'),
    dueDate: rawDueDate ? new Date(rawDueDate).toISOString() : null,
    expReward: formData.get('expReward') || 30,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data tugas tidak valid.',
    };
  }

  const { data: cls } = await supabase
    .from('classes')
    .select('id, name')
    .eq('id', parsed.data.classId)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Kelas tidak ditemukan atau bukan tanggung jawab Anda.' };
  }

  const { data: assignment, error } = await supabase
    .from('assignments')
    .insert({
      class_id: parsed.data.classId,
      title: parsed.data.title,
      description: parsed.data.description,
      due_date: parsed.data.dueDate || null,
      assignment_type: 'task',
      exp_reward: parsed.data.expReward,
      created_by: profile.id,
    })
    .select('id, title')
    .single();

  if (error || !assignment) {
    return { success: false, message: error?.message || 'Gagal membuat tugas.' };
  }

  await notifyClassMembers({
    classId: parsed.data.classId,
    excludeUserId: profile.id,
    type: 'assignment',
    title: `Tugas Baru: ${parsed.data.title}`,
    message: `Kelas ${cls.name} • Kumpulkan tautan video tugas Anda (+${parsed.data.expReward} EXP).`,
    linkUrl: `/assignments/${assignment.id}`,
  });

  revalidatePath('/assignments');
  revalidatePath('/dashboard');
  return { success: true, message: `Tugas "${assignment.title}" berhasil diterbitkan!` };
}

/**
 * Guru memperbarui Tugas Teks yang sudah dipublikasikan.
 */
export async function updateTextAssignmentAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat mengedit tugas.' };
  }

  const rawDueDate = String(formData.get('dueDate') || '').trim();
  const parsed = textAssignmentUpdateSchema.safeParse({
    id: formData.get('id'),
    title: formData.get('title'),
    description: formData.get('description'),
    dueDate: rawDueDate ? new Date(rawDueDate).toISOString() : null,
    expReward: formData.get('expReward') || 30,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data tugas tidak valid.',
    };
  }

  const { error } = await supabase
    .from('assignments')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      due_date: parsed.data.dueDate || null,
      exp_reward: parsed.data.expReward,
    })
    .eq('id', parsed.data.id)
    .eq('created_by', profile.id);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath('/assignments');
  revalidatePath(`/assignments/${parsed.data.id}`);
  revalidatePath('/dashboard');
  return { success: true, message: `Tugas "${parsed.data.title}" berhasil diperbarui!` };
}

/**
 * Mengambil data Quiz Bertahap beserta kunci jawaban untuk diedit oleh Guru pembuatnya.
 */
export async function getPracticeQuizForEditAction(assignmentId: string) {
  const { profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Akses ditolak.' };
  }

  const admin = createAdminClient();
  const { data: assignment } = await admin
    .from('assignments')
    .select('*')
    .eq('id', assignmentId)
    .eq('created_by', profile.id)
    .single();

  if (!assignment) {
    return { success: false, message: 'Quiz tidak ditemukan atau bukan milik Anda.' };
  }

  const { data: questions } = await admin
    .from('assignment_questions')
    .select('*')
    .eq('assignment_id', assignmentId)
    .order('question_order', { ascending: true });

  return {
    success: true,
    assignment,
    questions: questions || [],
  };
}

/**
 * Guru memperbarui Quiz Bertahap (metadata + daftar soal).
 */
export async function updateAssignmentAction(payload: unknown) {
  const { profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat mengedit quiz.' };
  }

  const parsed = assignmentUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data quiz tidak valid.',
    };
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('assignments')
    .select('id, created_by')
    .eq('id', parsed.data.id)
    .eq('created_by', profile.id)
    .single();

  if (!existing) {
    return { success: false, message: 'Quiz tidak ditemukan atau bukan milik Anda.' };
  }

  const { error: updErr } = await admin
    .from('assignments')
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      due_date: parsed.data.dueDate || null,
      exp_per_question: parsed.data.expPerQuestion,
      completion_bonus_exp: parsed.data.completionBonusExp,
    })
    .eq('id', parsed.data.id);

  if (updErr) {
    return { success: false, message: updErr.message };
  }

  const { data: oldQuestions } = await admin
    .from('assignment_questions')
    .select('id')
    .eq('assignment_id', parsed.data.id);

  const keepIds = new Set(
    parsed.data.questions.map((q) => q.id).filter(Boolean) as string[]
  );
  const toDeleteIds = (oldQuestions || [])
    .map((q) => q.id)
    .filter((id) => !keepIds.has(id));

  if (toDeleteIds.length > 0) {
    await admin.from('assignment_questions').delete().in('id', toDeleteIds);
  }

  // Offset sementara question_order agar tidak bentrok constraint UNIQUE (assignment_id, question_order)
  for (let i = 0; i < parsed.data.questions.length; i++) {
    const q = parsed.data.questions[i];
    if (q.id) {
      await admin
        .from('assignment_questions')
        .update({ question_order: 10000 + i })
        .eq('id', q.id)
        .eq('assignment_id', parsed.data.id);
    }
  }

  for (let i = 0; i < parsed.data.questions.length; i++) {
    const q = parsed.data.questions[i];
    const rowData = {
      question_order: i + 1,
      question_type: q.questionType,
      prompt: q.prompt,
      options: q.options,
      correct_answer: q.correctAnswer,
      grading_keywords: q.gradingKeywords,
      hint: q.hint,
    };

    if (q.id) {
      await admin
        .from('assignment_questions')
        .update(rowData)
        .eq('id', q.id)
        .eq('assignment_id', parsed.data.id);
    } else {
      await admin.from('assignment_questions').insert({
        assignment_id: parsed.data.id,
        ...rowData,
      });
    }
  }

  revalidatePath('/quiz');
  revalidatePath(`/quiz/practice/${parsed.data.id}`);
  revalidatePath('/dashboard');
  return { success: true, message: `Quiz "${parsed.data.title}" berhasil diperbarui!` };
}

/**
 * Siswa mengumpulkan atau memperbarui tautan video untuk Tugas Teks.
 */
export async function submitVideoAssignmentAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'siswa') {
    return { success: false, message: 'Hanya siswa yang dapat mengumpulkan tugas.' };
  }

  const parsed = submitVideoAssignmentSchema.safeParse({
    assignmentId: formData.get('assignmentId'),
    videoUrl: formData.get('videoUrl'),
    studentNote: formData.get('studentNote') || '',
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data pengumpulan tidak valid.',
    };
  }

  const { data: assignment } = await supabase
    .from('assignments')
    .select('id, title, created_by')
    .eq('id', parsed.data.assignmentId)
    .single();

  if (!assignment) {
    return { success: false, message: 'Tugas tidak ditemukan atau Anda bukan anggota kelas.' };
  }

  const admin = createAdminClient();
  const { error } = await admin.from('assignment_submissions').upsert(
    {
      assignment_id: assignment.id,
      student_id: profile.id,
      status: 'completed',
      completed_all: true,
      video_url: parsed.data.videoUrl,
      student_note: parsed.data.studentNote,
      submitted_at: new Date().toISOString(),
    },
    { onConflict: 'assignment_id,student_id' }
  );

  if (error) {
    return { success: false, message: error.message };
  }

  if (assignment.created_by !== profile.id) {
    await createNotification({
      userId: assignment.created_by,
      type: 'assignment',
      title: `Pengumpulan Tugas: ${assignment.title}`,
      message: `${profile.full_name} telah mengumpulkan tautan video tugas.`,
      linkUrl: `/assignments/${assignment.id}`,
    });
  }

  revalidatePath(`/assignments/${assignment.id}`);
  revalidatePath('/assignments');
  revalidatePath('/dashboard');
  return { success: true, message: 'Tautan video tugas berhasil dikumpulkan!' };
}

/**
 * Guru memberikan nilai & feedback pada pengumpulan video tugas siswa.
 */
export async function gradeTextSubmissionAction(payload: {
  submissionId: string;
  score: number;
  feedback: string;
}) {
  const { profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat menilai tugas.' };
  }

  const parsed = gradeTextSubmissionSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data penilaian tidak valid.',
    };
  }

  const admin = createAdminClient();
  const { data: sub } = await admin
    .from('assignment_submissions')
    .select('id, assignment_id, student_id, exp_claimed')
    .eq('id', parsed.data.submissionId)
    .single();

  if (!sub) {
    return { success: false, message: 'Pengumpulan tugas tidak ditemukan.' };
  }

  const { data: assignment } = await admin
    .from('assignments')
    .select('id, title, class_id, exp_reward')
    .eq('id', sub.assignment_id)
    .single();

  if (!assignment) {
    return { success: false, message: 'Tugas tidak ditemukan.' };
  }

  const { data: cls } = await admin
    .from('classes')
    .select('id')
    .eq('id', assignment.class_id)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Anda bukan guru pengampu kelas ini.' };
  }

  const { error } = await admin
    .from('assignment_submissions')
    .update({
      score: parsed.data.score,
      feedback: parsed.data.feedback,
      graded_by: profile.id,
      graded_at: new Date().toISOString(),
      exp_claimed: true,
    })
    .eq('id', sub.id);

  if (error) {
    return { success: false, message: error.message };
  }

  const reward = assignment.exp_reward ?? 30;
  if (!sub.exp_claimed && reward > 0) {
    await awardExpIdempotent({
      userId: sub.student_id,
      amount: reward,
      reason: `Menyelesaikan Tugas: ${assignment.title}`,
      sourceType: 'assignment_bonus',
      sourceId: assignment.id,
      idempotencyKey: `task_sub:${sub.id}`,
    });
    await syncStudentBadges(sub.student_id);
  }

  await createNotification({
    userId: sub.student_id,
    type: 'grade',
    title: `Nilai Tugas: ${assignment.title}`,
    message: `Tugas Anda mendapat nilai ${parsed.data.score}${
      parsed.data.feedback ? ` • Catatan: ${parsed.data.feedback}` : ''
    }`,
    linkUrl: `/assignments/${assignment.id}`,
  });

  revalidatePath(`/assignments/${assignment.id}`);
  revalidatePath('/assignments');
  revalidatePath('/dashboard');
  return { success: true, message: `Nilai ${parsed.data.score} berhasil disimpan!` };
}

/**
 * Guru & Siswa menambahkan komentar pada pengumpulan tugas.
 */
export async function addAssignmentCommentAction(formData: FormData) {
  const { supabase, profile } = await requireAuthenticatedProfile();

  const parsed = assignmentCommentSchema.safeParse({
    submissionId: formData.get('submissionId'),
    content: formData.get('content'),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Komentar tidak valid.',
    };
  }

  const admin = createAdminClient();
  const { data: sub } = await admin
    .from('assignment_submissions')
    .select('id, assignment_id, student_id, assignment:assignments(id, title, class_id, created_by)')
    .eq('id', parsed.data.submissionId)
    .single();

  if (!sub || !sub.assignment) {
    return { success: false, message: 'Pengumpulan tugas tidak ditemukan.' };
  }

  const asg = Array.isArray(sub.assignment) ? sub.assignment[0] : sub.assignment;

  const { error } = await supabase.from('assignment_comments').insert({
    submission_id: parsed.data.submissionId,
    author_id: profile.id,
    content: parsed.data.content,
  });

  if (error) {
    return { success: false, message: error.message };
  }

  const recipientId = profile.id === sub.student_id ? asg.created_by : sub.student_id;
  if (recipientId && recipientId !== profile.id) {
    await createNotification({
      userId: recipientId,
      type: 'feedback',
      title: `Komentar Baru di "${asg.title}"`,
      message: `${profile.full_name}: ${parsed.data.content.slice(0, 100)}`,
      linkUrl: `/assignments/${asg.id}`,
    });
  }

  revalidatePath(`/assignments/${asg.id}`);
  return { success: true, message: 'Komentar terkirim!' };
}

/**
 * Mengirim dan menilai jawaban soal Tugas Bertahap di server.
 * Memvalidasi akses kelas dan mengunci soal sebelum soal sebelumnya lulus (>= passing_score).
 */
export async function submitAssignmentAnswerAction(payload: {
  assignmentId: string;
  questionId: string;
  answerText: string;
}) {
  const { supabase, profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'siswa') {
    return { success: false, message: 'Hanya siswa yang dapat mengumpulkan jawaban.' };
  }

  const parsed = submitAssignmentAnswerSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Jawaban tidak valid.',
    };
  }

  // Pastikan tugas dapat diakses siswa (RLS class_members)
  const { data: assignment } = await supabase
    .from('assignments')
    .select('id, title, passing_score, exp_per_question, completion_bonus_exp')
    .eq('id', parsed.data.assignmentId)
    .single();

  if (!assignment) {
    return { success: false, message: 'Tugas tidak ditemukan atau Anda bukan anggota kelas.' };
  }

  const admin = createAdminClient();

  // Ambil seluruh soal dengan kunci jawaban HANYA di server
  const { data: allQuestions } = await admin
    .from('assignment_questions')
    .select('*')
    .eq('assignment_id', assignment.id)
    .order('question_order', { ascending: true });

  if (!allQuestions || allQuestions.length === 0) {
    return { success: false, message: 'Soal tugas tidak tersedia.' };
  }

  const targetQuestion = allQuestions.find((q) => q.id === parsed.data.questionId);
  if (!targetQuestion) {
    return { success: false, message: 'Soal tidak ditemukan.' };
  }

  // Pastikan atau buat submission record
  let { data: submission } = await admin
    .from('assignment_submissions')
    .select('*')
    .eq('assignment_id', assignment.id)
    .eq('student_id', profile.id)
    .maybeSingle();

  if (!submission) {
    const { data: createdSub, error: subErr } = await admin
      .from('assignment_submissions')
      .insert({
        assignment_id: assignment.id,
        student_id: profile.id,
        status: 'in_progress',
        highest_unlocked_order: 1,
      })
      .select()
      .single();

    if (subErr || !createdSub) {
      return { success: false, message: subErr?.message || 'Gagal memulai tugas.' };
    }
    submission = createdSub;
  }

  // Ambil jawaban sebelumnya pada submission ini
  const { data: existingAnswers } = await admin
    .from('assignment_answers')
    .select('*')
    .eq('submission_id', submission.id);

  const answersByQuestionId = new Map(
    (existingAnswers || []).map((a) => [a.question_id, a])
  );

  // Validasi gatekeeper server: semua soal sebelum targetQuestion harus sudah is_passed = true
  for (const q of allQuestions) {
    if (q.question_order < targetQuestion.question_order) {
      const prevAns = answersByQuestionId.get(q.id);
      if (!prevAns || !prevAns.is_passed) {
        return {
          success: false,
          message: `Soal #${q.question_order} harus lulus dengan nilai minimal ${assignment.passing_score} sebelum membuka Soal #${targetQuestion.question_order}.`,
        };
      }
    }
  }

  // Nilai jawaban di server
  const graded = gradeAssignmentQuestion(
    {
      question_type: targetQuestion.question_type,
      correct_answer: targetQuestion.correct_answer,
      grading_keywords: targetQuestion.grading_keywords || [],
      hint: targetQuestion.hint || '',
    },
    parsed.data.answerText,
    assignment.passing_score
  );

  const prevTargetAns = answersByQuestionId.get(targetQuestion.id);
  const newAttemptsCount = (prevTargetAns?.attempts_count || 0) + 1;
  const alreadyClaimedExp = prevTargetAns?.exp_claimed || false;

  const { data: savedAnswer, error: ansErr } = await admin
    .from('assignment_answers')
    .upsert(
      {
        submission_id: submission.id,
        question_id: targetQuestion.id,
        student_id: profile.id,
        answer_text: parsed.data.answerText,
        score: graded.score,
        is_passed: graded.isPassed,
        attempts_count: newAttemptsCount,
        exp_claimed: alreadyClaimedExp || graded.isPassed,
        feedback: graded.feedback,
        graded_at: new Date().toISOString(),
      },
      { onConflict: 'submission_id,question_id' }
    )
    .select()
    .single();

  if (ansErr) {
    return { success: false, message: ansErr.message };
  }

  // Catat jawaban terbaru ke map untuk evaluasi kelulusan keseluruhan
  answersByQuestionId.set(targetQuestion.id, savedAnswer);

  let expMessage = '';
  if (graded.isPassed && !alreadyClaimedExp) {
    const expRes = await awardExpIdempotent({
      userId: profile.id,
      amount: assignment.exp_per_question,
      reason: `Lulus Soal #${targetQuestion.question_order} (${assignment.title})`,
      sourceType: 'assignment_question',
      sourceId: `${assignment.id}:${targetQuestion.id}`,
      idempotencyKey: `asg_q:${profile.id}:${targetQuestion.id}`,
    });
    if (expRes.awarded) {
      expMessage = ` (+${assignment.exp_per_question} EXP)`;
    }
  }

  // Hitung soal terbuka tertinggi dan status completed_all
  let highestUnlocked = 1;
  let allPassed = true;
  for (const q of allQuestions) {
    const ans = answersByQuestionId.get(q.id);
    if (ans?.is_passed) {
      highestUnlocked = Math.min(allQuestions.length, q.question_order + 1);
    } else {
      allPassed = false;
      break;
    }
  }

  let bonusAwarded = false;
  if (allPassed && !submission.bonus_claimed && assignment.completion_bonus_exp > 0) {
    const bonusRes = await awardExpIdempotent({
      userId: profile.id,
      amount: assignment.completion_bonus_exp,
      reason: `Bonus Menuntaskan Tugas: ${assignment.title}`,
      sourceType: 'assignment_bonus',
      sourceId: assignment.id,
      idempotencyKey: `asg_bonus:${profile.id}:${assignment.id}`,
    });
    bonusAwarded = !!bonusRes.awarded;
  }

  await admin
    .from('assignment_submissions')
    .update({
      status: allPassed ? 'completed' : 'in_progress',
      completed_all: allPassed,
      bonus_claimed: submission.bonus_claimed || bonusAwarded,
      highest_unlocked_order: highestUnlocked,
      submitted_at: allPassed ? new Date().toISOString() : submission.submitted_at,
    })
    .eq('id', submission.id);

  await syncStudentBadges(profile.id);
  revalidatePath(`/assignments/${assignment.id}`);
  revalidatePath('/assignments');
  revalidatePath('/dashboard');
  revalidatePath('/profile');

  return {
    success: true,
    passed: graded.isPassed,
    score: graded.score,
    feedback: graded.feedback,
    completedAll: allPassed,
    message: graded.isPassed
      ? `Nilai ${graded.score}! Lulus soal #${targetQuestion.question_order}${expMessage}.`
      : `Nilai ${graded.score} (< ${assignment.passing_score}). Silakan revisi dan coba lagi.`,
  };
}

/**
 * Penilaian manual oleh guru untuk mengoreksi skor & feedback soal siswa.
 */
export async function manualGradeAnswerAction(payload: {
  answerId: string;
  score: number;
  feedback: string;
}) {
  const { profile } = await requireAuthenticatedProfile();
  if (profile.role !== 'guru') {
    return { success: false, message: 'Hanya guru yang dapat memberikan penilaian manual.' };
  }

  const parsed = manualGradeSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || 'Data penilaian tidak valid.',
    };
  }

  const admin = createAdminClient();
  const { data: answer } = await admin
    .from('assignment_answers')
    .select(
      '*, submission:assignment_submissions(id, assignment_id, bonus_claimed), question:assignment_questions(id, question_order)'
    )
    .eq('id', parsed.data.answerId)
    .single();

  if (!answer) {
    return { success: false, message: 'Jawaban siswa tidak ditemukan.' };
  }

  const { data: assignment } = await admin
    .from('assignments')
    .select('id, title, passing_score, exp_per_question, completion_bonus_exp, class_id')
    .eq('id', answer.submission.assignment_id)
    .single();

  if (!assignment) {
    return { success: false, message: 'Tugas tidak ditemukan.' };
  }

  // Pastikan guru adalah pemilik kelas tugas tersebut
  const { data: cls } = await admin
    .from('classes')
    .select('id')
    .eq('id', assignment.class_id)
    .eq('teacher_id', profile.id)
    .single();

  if (!cls) {
    return { success: false, message: 'Anda bukan guru pengampu kelas ini.' };
  }

  const isPassed = parsed.data.score >= assignment.passing_score;
  const feedbackText =
    parsed.data.feedback ||
    (isPassed ? 'Dinilai lulus oleh Guru.' : 'Perlu revisi sesuai catatan Guru.');

  await admin
    .from('assignment_answers')
    .update({
      score: parsed.data.score,
      is_passed: isPassed,
      feedback: feedbackText,
      graded_by: profile.id,
      graded_at: new Date().toISOString(),
      exp_claimed: answer.exp_claimed || isPassed,
    })
    .eq('id', answer.id);

  if (isPassed && !answer.exp_claimed) {
    await awardExpIdempotent({
      userId: answer.student_id,
      amount: assignment.exp_per_question,
      reason: `Lulus Soal #${answer.question.question_order} (Penilaian Guru - ${assignment.title})`,
      sourceType: 'assignment_question',
      sourceId: `${assignment.id}:${answer.question_id}`,
      idempotencyKey: `asg_q:${answer.student_id}:${answer.question_id}`,
    });
  }

  // Re-evaluasi progres submission
  const [{ data: allQ }, { data: allAns }] = await Promise.all([
    admin
      .from('assignment_questions')
      .select('id, question_order')
      .eq('assignment_id', assignment.id)
      .order('question_order', { ascending: true }),
    admin
      .from('assignment_answers')
      .select('question_id, is_passed')
      .eq('submission_id', answer.submission.id),
  ]);

  const passMap = new Map((allAns || []).map((a) => [a.question_id, a.is_passed]));
  let highestUnlocked = 1;
  let allPassed = true;
  for (const q of allQ || []) {
    if (passMap.get(q.id)) {
      highestUnlocked = Math.min((allQ || []).length, q.question_order + 1);
    } else {
      allPassed = false;
      break;
    }
  }

  let bonusAwarded = false;
  if (allPassed && !answer.submission.bonus_claimed && assignment.completion_bonus_exp > 0) {
    const bonusRes = await awardExpIdempotent({
      userId: answer.student_id,
      amount: assignment.completion_bonus_exp,
      reason: `Bonus Menuntaskan Tugas: ${assignment.title}`,
      sourceType: 'assignment_bonus',
      sourceId: assignment.id,
      idempotencyKey: `asg_bonus:${answer.student_id}:${assignment.id}`,
    });
    bonusAwarded = !!bonusRes.awarded;
  }

  await admin
    .from('assignment_submissions')
    .update({
      status: allPassed ? 'completed' : 'in_progress',
      completed_all: allPassed,
      bonus_claimed: answer.submission.bonus_claimed || bonusAwarded,
      highest_unlocked_order: highestUnlocked,
    })
    .eq('id', answer.submission.id);

  await createNotification({
    userId: answer.student_id,
    type: 'grade',
    title: `Penilaian Guru: ${assignment.title}`,
    message: `Soal #${answer.question.question_order} mendapat nilai ${parsed.data.score}. Catatan: ${feedbackText}`,
    linkUrl: `/assignments/${assignment.id}`,
  });

  await syncStudentBadges(answer.student_id);
  revalidatePath(`/assignments/${assignment.id}`);
  revalidatePath('/assignments');

  return {
    success: true,
    message: `Nilai diperbarui menjadi ${parsed.data.score}!`,
  };
}
