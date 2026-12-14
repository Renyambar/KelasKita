'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { resetPasswordAction } from '@/services/auth.actions';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await resetPasswordAction(formData);
      if (res.success) {
        showToast(res.message, 'success');
        setTimeout(() => router.push('/dashboard'), 1200);
      } else {
        setErrorMsg(res.message);
        showToast(res.message, 'error');
      }
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-900 via-slate-900 to-emerald-900 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
        <h1 className="text-2xl font-black text-slate-800">Atur Ulang Kata Sandi</h1>
        <p className="mt-1 text-xs text-slate-500">
          Masukkan kata sandi baru untuk akun KelasKita Anda.
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-xs font-bold text-slate-600"
            >
              Kata Sandi Baru
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1 block text-xs font-bold text-slate-600"
            >
              Konfirmasi Kata Sandi Baru
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                required
                minLength={6}
                placeholder="Ulangi kata sandi baru"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <Button type="submit" loading={isPending} className="w-full" size="lg">
            Simpan Kata Sandi Baru
          </Button>
        </form>
      </div>
    </div>
  );
}
