'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { forgotPasswordAction } from '@/services/auth.actions';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';

export default function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await forgotPasswordAction(formData);
      setFeedback({ ok: res.success, text: res.message });
      showToast(res.message, res.success ? 'success' : 'error');
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-900 via-slate-900 to-emerald-900 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
        <Link
          href="/login"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Login
        </Link>
        <h1 className="text-2xl font-black text-slate-800">Lupa Kata Sandi</h1>
        <p className="mt-1 text-xs text-slate-500">
          Masukkan email terdaftar Anda untuk menerima tautan reset kata sandi.
        </p>

        {feedback && (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-xs font-semibold ${
              feedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-xs font-bold text-slate-600"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                id="email"
                name="email"
                type="email"
                required
                placeholder="nama@sekolah.sch.id"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <Button type="submit" loading={isPending} className="w-full" size="lg">
            Kirim Tautan Reset
          </Button>
        </form>
      </div>
    </div>
  );
}
