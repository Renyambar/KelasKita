/**
 * Script Seeding Admin KelasKita LMS
 * Menjalankan pembuatan akun demo Guru & Siswa, kelas, materi, video, tugas bertahap,
 * Quiz Game, postingan forum, dan riwayat EXP secara idempoten melalui Supabase Admin API.
 *
 * Cara pakai:
 *   1. Pastikan .env.local sudah berisi NEXT_PUBLIC_SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY.
 *   2. Set SEED_DEMO_PASSWORD pada environment (atau default dev lokal).
 *   3. Jalankan: npx tsx scripts/seed-demo.ts
 */

import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const demoPassword = process.env.SEED_DEMO_PASSWORD || 'KelasKita#2026!';

if (!url || !serviceKey) {
  console.error(
    'ERROR: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diset di environment.'
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureUser(params: {
  email: string;
  fullName: string;
  role: 'guru' | 'siswa';
}) {
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
  const existing = list?.users.find(
    (u) => u.email?.toLowerCase() === params.email.toLowerCase()
  );

  if (existing) {
    if (params.role === 'guru') {
      await admin
        .from('profiles')
        .update({ role: 'guru', full_name: params.fullName })
        .eq('id', existing.id);
    }
    return existing.id;
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: params.email,
    password: demoPassword,
    email_confirm: true,
    user_metadata: { full_name: params.fullName },
    app_metadata:
      params.role === 'guru' ? { provisioned_role: 'guru' } : undefined,
  });

  if (error || !data.user) {
    throw new Error(`Gagal membuat user ${params.email}: ${error?.message}`);
  }

  if (params.role === 'guru') {
    await admin
      .from('profiles')
      .update({ role: 'guru', full_name: params.fullName, total_exp: 0 })
      .eq('id', data.user.id);
    await admin
      .from('exp_transactions')
      .delete()
      .eq('idempotency_key', `orientation:${data.user.id}`);
  }

  return data.user.id;
}

async function runSeed() {
  console.log('Memulai seeding KelasKita LMS...');

  const teacherId = await ensureUser({
    email: 'guru@kelaskita.id',
    fullName: 'Budi Santoso, S.Pd.',
    role: 'guru',
  });
  const auliaId = await ensureUser({
    email: 'siswa@kelaskita.id',
    fullName: 'Aulia Rahma',
    role: 'siswa',
  });
  const dimasId = await ensureUser({
    email: 'dimas@kelaskita.id',
    fullName: 'Dimas Pratama',
    role: 'siswa',
  });
  const sitiId = await ensureUser({
    email: 'siti@kelaskita.id',
    fullName: 'Siti Nurhaliza',
    role: 'siswa',
  });

  // 1. Seed Kelas
  const { data: mtkClass } = await admin
    .from('classes')
    .upsert(
      {
        name: 'Matematika X-A',
        code: 'MTK-10A',
        description: 'Fokus pada Aljabar Linear, SPLDV, dan Penalaran Logika.',
        color_gradient: 'from-indigo-600 to-blue-600',
        teacher_id: teacherId,
      },
      { onConflict: 'code' }
    )
    .select()
    .single();

  const { data: ipaClass } = await admin
    .from('classes')
    .upsert(
      {
        name: 'Fisika Dasar X-A',
        code: 'FIS-10A',
        description: 'Mempelajari Hukum Newton, Gaya, Gerak, dan Energi.',
        color_gradient: 'from-emerald-600 to-teal-600',
        teacher_id: teacherId,
      },
      { onConflict: 'code' }
    )
    .select()
    .single();

  if (!mtkClass || !ipaClass) {
    throw new Error('Gagal membuat kelas demo.');
  }

  // 2. Daftarkan Siswa ke Kelas (class_members)
  for (const cid of [mtkClass.id, ipaClass.id]) {
    for (const sid of [auliaId, dimasId, sitiId]) {
      await admin
        .from('class_members')
        .upsert({ class_id: cid, student_id: sid }, { onConflict: 'class_id,student_id' });
    }
  }

  // 3. Seed Materi jika belum ada
  const { count: matCount } = await admin
    .from('materials')
    .select('id', { count: 'exact', head: true })
    .eq('class_id', mtkClass.id);

  if (!matCount) {
    await admin.from('materials').insert([
      {
        class_id: mtkClass.id,
        title: 'Modul Ringkas: Pengantar Aljabar & SPLDV',
        category: 'Aljabar',
        content:
          'Sistem Persamaan Linear Dua Variabel (SPLDV) adalah sistem persamaan yang memiliki dua variabel berpangkat satu. Metode penyelesaiannya meliputi Grafik, Substitusi, Eliminasi, dan Campuran.',
        exp_reward: 20,
        created_by: teacherId,
      },
      {
        class_id: ipaClass.id,
        title: 'Rangkuman Hukum I, II, dan III Newton',
        category: 'Mekanika',
        content:
          'Hukum I Newton membahas inersia (ΣF = 0). Hukum II Newton menyatakan F = m × a. Hukum III Newton menjelaskan gaya aksi dan reaksi yang sama besar dan berlawanan arah.',
        exp_reward: 20,
        created_by: teacherId,
      },
    ]);
  }

  // 4. Seed Video Pembelajaran jika belum ada
  const { count: vidCount } = await admin
    .from('videos')
    .select('id', { count: 'exact', head: true })
    .eq('class_id', mtkClass.id);

  if (!vidCount) {
    await admin.from('videos').insert([
      {
        class_id: mtkClass.id,
        title: 'Konsep Dasar Aljabar & SPLDV',
        category: 'Aljabar Linear',
        description:
          'Pelajari konsep dasar Sistem Persamaan Linear Dua Variabel (SPLDV) secara visual dan mudah dipahami.',
        source_type: 'interactive',
        source_url: '',
        duration_seconds: 60,
        exp_reward: 25,
        gradient: 'from-indigo-600 via-violet-600 to-purple-700',
        chapters: [
          {
            timeSec: 0,
            label: 'Pengenalan Variabel & Persamaan',
            slideTitle: 'Apa itu SPLDV?',
            slidePoints: [
              'Terdiri dari dua persamaan linear',
              'Memiliki dua variabel (misal x dan y)',
              'Pangkat tertinggi setiap variabel adalah 1',
            ],
            subtitle:
              'SPLDV adalah sistem yang terdiri dari dua persamaan linear dengan dua variabel seperti x dan y.',
          },
          {
            timeSec: 20,
            label: 'Bentuk Umum SPLDV',
            slideTitle: 'Bentuk Umum: ax + by = c',
            slidePoints: [
              'a dan b disebut koefisien',
              'x dan y adalah variabel yang dicari',
              'c adalah konstanta tetap',
            ],
            subtitle:
              'Bentuk umumnya ditulis ax + by = c. Contohnya: 2x + y = 10 dan x - y = 2.',
          },
          {
            timeSec: 40,
            label: 'Contoh Penerapan Sehari-hari',
            slideTitle: 'SPLDV di Kehidupan Nyata',
            slidePoints: [
              'Menghitung harga satuan buku & pensil',
              'Menentukan umur dua orang',
              'Mengatur anggaran belanja harian',
            ],
            subtitle:
              'Dengan SPLDV, kita bisa mencari harga satuan barang hanya dari total belanja yang berbeda.',
          },
        ],
        created_by: teacherId,
      },
      {
        class_id: ipaClass.id,
        title: 'Pengantar Hukum Newton & Gaya',
        category: 'Fisika Dasar',
        description:
          'Memahami Hukum I, II, dan III Newton beserta contoh penerapannya pada gerak benda.',
        source_type: 'interactive',
        source_url: '',
        duration_seconds: 60,
        exp_reward: 25,
        gradient: 'from-amber-500 via-orange-600 to-rose-600',
        chapters: [
          {
            timeSec: 0,
            label: 'Hukum I Newton (Inersia)',
            slideTitle: 'Hukum I Newton: ΣF = 0',
            slidePoints: [
              'Benda diam cenderung tetap diam',
              'Benda bergerak tetap bergerak lurus beraturan',
              'Disebut sifat kelembaman (inersia)',
            ],
            subtitle:
              'Saat bus direm mendadak, tubuh kita terdorong ke depan akibat sifat inersia.',
          },
          {
            timeSec: 30,
            label: 'Hukum II & III Newton',
            slideTitle: 'F = m × a dan Aksi-Reaksi',
            slidePoints: [
              'Percepatan berbanding lurus dengan gaya',
              'Setiap aksi menimbulkan reaksi berlawanan arah',
            ],
            subtitle: 'Peluncuran roket memanfaatkan gaya aksi-reaksi.',
          },
        ],
        created_by: teacherId,
      },
    ]);
  }

  // 5. Seed Tugas Bertahap jika belum ada
  const { count: asgCount } = await admin
    .from('assignments')
    .select('id', { count: 'exact', head: true })
    .eq('class_id', mtkClass.id);

  if (!asgCount) {
    const { data: asg } = await admin
      .from('assignments')
      .insert({
        class_id: mtkClass.id,
        title: 'Tugas Bertahap: Aljabar & SPLDV',
        description:
          'Selesaikan setiap soal secara berurutan. Kamu wajib meraih nilai minimal 85 pada tiap soal untuk membuka soal berikutnya!',
        passing_score: 85,
        exp_per_question: 20,
        completion_bonus_exp: 30,
        created_by: teacherId,
      })
      .select()
      .single();

    if (asg) {
      await admin.from('assignment_questions').insert([
        {
          assignment_id: asg.id,
          question_order: 1,
          question_type: 'mcq',
          prompt: 'Jika 2x + 4 = 14, berapakah nilai x?',
          options: ['3', '5', '7', '9'],
          correct_answer: '5',
          grading_keywords: [],
          hint: 'Kurangi kedua ruas dengan 4, lalu bagi dengan 2.',
        },
        {
          assignment_id: asg.id,
          question_order: 2,
          question_type: 'mcq',
          prompt: 'Diketahui x + y = 10 dan x - y = 2. Berapakah nilai x dan y?',
          options: ['x = 6, y = 4', 'x = 7, y = 3', 'x = 5, y = 5', 'x = 8, y = 2'],
          correct_answer: 'x = 6, y = 4',
          grading_keywords: [],
          hint: 'Jumlahkan kedua persamaan: 2x = 12, maka x = 6.',
        },
        {
          assignment_id: asg.id,
          question_order: 3,
          question_type: 'short',
          prompt:
            'Harga 1 buku dan 1 pensil adalah Rp10.000. Jika harga buku Rp7.000, tuliskan harga 1 pensil (angka saja, misal: 3000):',
          options: [],
          correct_answer: '3000',
          grading_keywords: ['3000', '3.000'],
          hint: 'Kurangkan total harga dengan harga buku.',
        },
        {
          assignment_id: asg.id,
          question_order: 4,
          question_type: 'essay',
          prompt:
            'Jelaskan secara singkat perbedaan metode eliminasi dan substitusi pada SPLDV!',
          options: [],
          correct_answer: '',
          grading_keywords: ['eliminasi', 'hilang', 'substitusi', 'ganti', 'variabel'],
          hint: 'Sebutkan eliminasi (menghilangkan variabel) dan substitusi (mengganti variabel).',
        },
      ]);
    }
  }

  // 6. Seed Quiz Game jika belum ada
  const { count: qgCount } = await admin
    .from('quiz_games')
    .select('id', { count: 'exact', head: true })
    .eq('class_id', mtkClass.id);

  if (!qgCount) {
    const { data: qg } = await admin
      .from('quiz_games')
      .insert({
        class_id: mtkClass.id,
        title: 'Tantangan Aljabar Kilat',
        category: 'Matematika',
        difficulty: 'Menengah',
        time_per_question: 20,
        exp_reward: 35,
        gradient: 'from-indigo-600 via-purple-600 to-fuchsia-600',
        created_by: teacherId,
      })
      .select()
      .single();

    if (qg) {
      await admin.from('quiz_questions').insert([
        {
          game_id: qg.id,
          question_order: 1,
          prompt: 'Berapakah hasil dari 3x = 27?',
          options: ['7', '8', '9', '10'],
          correct_option_index: 2,
          hint: 'Bagi 27 dengan 3.',
        },
        {
          game_id: qg.id,
          question_order: 2,
          prompt: 'Jika a = 4 dan b = 3, maka 2a + b = ...',
          options: ['10', '11', '12', '14'],
          correct_option_index: 1,
          hint: 'Hitung 2 x 4 terlebih dahulu lalu tambah 3.',
        },
        {
          game_id: qg.id,
          question_order: 3,
          prompt: 'Nilai y yang memenuhi y - 7 = 15 adalah...',
          options: ['20', '21', '22', '23'],
          correct_option_index: 2,
          hint: 'Pindahkan -7 ke ruas kanan menjadi +7.',
        },
      ]);
    }
  }

  // 7. Seed Forum Post jika belum ada
  const { count: fpCount } = await admin
    .from('forum_posts')
    .select('id', { count: 'exact', head: true })
    .eq('class_id', mtkClass.id);

  if (!fpCount) {
    await admin.from('forum_posts').insert({
      class_id: mtkClass.id,
      author_id: teacherId,
      title: 'Pengumuman: Target Nilai Minimal 85 untuk Tugas Bertahap',
      content:
        'Halo anak-anak! Mulai minggu ini, setiap soal di Tugas Bertahap memerlukan nilai minimal 85 agar bisa lanjut ke soal berikutnya. Jangan lupa tonton Video Pembelajaran dulu sebelum mengerjakan ya!',
      is_pinned: true,
      is_announcement: true,
    });
  }

  // 8. Seed EXP awal untuk demo siswa
  await admin.rpc('award_exp_idempotent', {
    p_user_id: auliaId,
    p_amount: 160,
    p_reason: 'Bonus Orientasi & Aktivitas Awal Kelas',
    p_source_type: 'orientation',
    p_source_id: 'seed-aulia',
    p_idempotency_key: 'seed:aulia:initial',
  });
  await admin.rpc('award_exp_idempotent', {
    p_user_id: dimasId,
    p_amount: 245,
    p_reason: 'Aktivitas Tugas, Video & Quiz Game',
    p_source_type: 'orientation',
    p_source_id: 'seed-dimas',
    p_idempotency_key: 'seed:dimas:initial',
  });
  await admin.rpc('award_exp_idempotent', {
    p_user_id: sitiId,
    p_amount: 125,
    p_reason: 'Aktivitas Belajar Mingguan',
    p_source_type: 'orientation',
    p_source_id: 'seed-siti',
    p_idempotency_key: 'seed:siti:initial',
  });

  console.log('Seeding KelasKita LMS selesai dengan sukses!');
}

runSeed().catch((err) => {
  console.error(err);
  process.exit(1);
});
