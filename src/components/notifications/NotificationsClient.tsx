'use client';

import React, { useTransition } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import type { NotificationItem } from '@/types';
import { formatDateID } from '@/lib/utils';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/services/notification.actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/States';

export function NotificationsClient({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  const [isPending, startTransition] = useTransition();
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAll = () => {
    startTransition(async () => {
      await markAllNotificationsReadAction();
    });
  };

  const handleMarkOne = (id: string) => {
    startTransition(async () => {
      await markNotificationReadAction(id);
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-800">Pusat Notifikasi</h1>
          <p className="text-xs text-slate-500">
            Informasi tugas baru, materi, video, hasil penilaian, balasan forum, dan
            pencapaian level.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            loading={isPending}
            onClick={handleMarkAll}
          >
            <CheckCheck className="h-4 w-4" />
            Tandai Semua Dibaca ({unreadCount})
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="Belum Ada Notifikasi"
          description="Aktivitas terbaru kelas dan pencapaian belajar Anda akan muncul di sini."
        />
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                n.is_read ? 'bg-white' : 'bg-indigo-50/60'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && (
                    <span className="h-2 w-2 rounded-full bg-indigo-600" />
                  )}
                  <h2 className="text-sm font-extrabold text-slate-800">{n.title}</h2>
                </div>
                <p className="text-xs text-slate-600">{n.message}</p>
                <p className="text-[11px] text-slate-400">
                  {formatDateID(n.created_at)}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkOne(n.id)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Tandai Dibaca
                  </button>
                )}
                <Link
                  href={n.link_url || '/dashboard'}
                  onClick={() => {
                    if (!n.is_read) handleMarkOne(n.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-indigo-700"
                >
                  Buka <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
