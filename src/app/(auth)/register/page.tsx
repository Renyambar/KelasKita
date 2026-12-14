import { RegisterForm } from '@/components/auth/RegisterForm';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role } = await searchParams;
  const initialRole = role === 'guru' ? 'guru' : 'siswa';
  const requireTeacherCode = Boolean(process.env.TEACHER_REGISTRATION_CODE?.trim());

  return (
    <RegisterForm
      initialRole={initialRole}
      requireTeacherCode={requireTeacherCode}
    />
  );
}
