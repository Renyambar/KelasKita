'use client';

import React, { useState, useTransition } from 'react';
import { RefreshCw, UserMinus } from 'lucide-react';
import {
  regenerateClassCodeAction,
  removeStudentFromClassAction,
} from '@/services/class.service';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useToast } from '@/components/ui/ToastProvider';

export function ClassDetailActions({
  classId,
  code,
}: {
  classId: string;
  code: string;
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const handleRegenerate = () => {
    startTransition(async () => {
      const res = await regenerateClassCodeAction(classId);
      showToast(res.message, res.success ? 'success' : 'error');
    });
  };

  return (
    <Button
      variant="secondary"
      size="sm"
      loading={isPending}
      onClick={handleRegenerate}
      title={`Kode aktif: ${code}`}
    >
      <RefreshCw className="h-3.5 w-3.5" />
      Buat Ulang Kode Kelas
    </Button>
  );
}

export function RemoveStudentButton({
  classId,
  studentId,
  studentName,
}: {
  classId: string;
  studentId: string;
  studentName: string;
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const handleRemove = () => {
    startTransition(async () => {
      const res = await removeStudentFromClassAction(classId, studentId);
      showToast(res.message, res.success ? 'success' : 'error');
      setOpen(false);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
        title={`Keluarkan ${studentName}`}
      >
        <UserMinus className="h-3 w-3" /> Keluarkan
      </button>

      <ConfirmModal
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={handleRemove}
        loading={isPending}
        title={`Keluarkan "${studentName}"?`}
        message="Siswa ini akan dihapus dari daftar anggota kelas dan perlu bergabung ulang menggunakan kode kelas."
        confirmLabel="Ya, Keluarkan"
      />
    </>
  );
}
