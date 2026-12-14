'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerClassName?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  headerClassName = 'bg-indigo-700 text-white',
  maxWidthClass = 'max-w-2xl',
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={cn(
          'my-8 w-full animate-modal overflow-hidden rounded-2xl bg-white shadow-2xl',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className={cn('flex items-start justify-between px-6 py-4', headerClassName)}>
            <div>
              <h3 className="text-lg font-extrabold">{title}</h3>
              {subtitle && <p className="mt-0.5 text-xs opacity-85">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal"
              className="rounded-lg p-1 opacity-80 transition hover:bg-white/10 hover:opacity-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
