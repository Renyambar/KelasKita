'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  GraduationCap,
  LayoutDashboard,
  PlayCircle,
  ListChecks,
  Gamepad2,
  BookOpen,
  MessagesSquare,
  Trophy,
  UserCircle,
  Bell,
  Menu,
  X,
  LogOut,
  Star,
  School,
} from 'lucide-react';
import type { ClassRoom, Profile } from '@/types';
import { getLevelInfo } from '@/lib/constants/gamification';
import { cn } from '@/lib/utils';
import { logoutAction } from '@/services/auth.actions';

interface DashboardShellProps {
  profile: Profile;
  classes: Pick<ClassRoom, 'id' | 'name' | 'code'>[];
  unreadNotifications: number;
  children: React.ReactNode;
}

export function DashboardShell({
  profile,
  classes,
  unreadNotifications,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isGuru = profile.role === 'guru';
  const lvl = getLevelInfo(profile.total_exp);
  const selectedClassId = searchParams.get('classId') || 'ALL';

  const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/classes', label: isGuru ? 'Manajemen Kelas' : 'Kelas Saya', icon: School },
    { href: '/materials', label: 'Materi Belajar', icon: BookOpen },
    { href: '/videos', label: 'Video Pembelajaran', icon: PlayCircle, badge: 'INTERAKTIF' },
    { href: '/assignments', label: isGuru ? 'Tugas & Penilaian' : 'Tugas Bertahap', icon: ListChecks },
    { href: '/quiz', label: 'Arena Quiz Game', icon: Gamepad2, badge: 'SERU' },
    { href: '/forum', label: 'Forum Diskusi', icon: MessagesSquare },
    { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    { href: '/notifications', label: 'Notifikasi', icon: Bell, count: unreadNotifications },
    { href: '/profile', label: isGuru ? 'Profil Guru' : 'Profil & Level', icon: UserCircle },
  ];

  const activeNavClass = isGuru
    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
    : 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20';

  const handleClassFilterChange = (classId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (classId === 'ALL') {
      params.delete('classId');
    } else {
      params.set('classId', classId);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const renderNavLinks = (closeOnClick = false) =>
    navItems.map((item) => {
      const Icon = item.icon;
      const isActive =
        pathname === item.href ||
        (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));

      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => closeOnClick && setMobileOpen(false)}
          className={cn(
            'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition',
            isActive ? activeNavClass : 'text-slate-600 hover:bg-slate-100'
          )}
        >
          <span className="flex items-center gap-3">
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </span>
          {item.count !== undefined && item.count > 0 && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                isActive ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-700'
              )}
            >
              {item.count}
            </span>
          )}
          {item.badge && !isActive && (
            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-700">
              {item.badge}
            </span>
          )}
        </Link>
      );
    });

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-4 lg:flex">
        <div className="space-y-6 overflow-y-auto">
          <Link href="/dashboard" className="flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="block font-black leading-none text-slate-800">
                KelasKita
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                LMS Interaktif
              </span>
            </div>
          </Link>

          <nav className="space-y-1">{renderNavLinks(false)}</nav>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-50 py-2.5 text-xs font-extrabold text-rose-600 transition hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-xl bg-slate-100 p-2 text-slate-700 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <select
              aria-label="Filter kelas"
              value={selectedClassId}
              onChange={(e) => handleClassFilterChange(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="ALL">Semua Kelas ({classes.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            {!isGuru && (
              <Link
                href="/profile"
                className="hidden items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800 sm:flex"
              >
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                <span>
                  Lv.{lvl.current.level} • {lvl.exp} EXP
                </span>
              </Link>
            )}

            <Link
              href="/notifications"
              aria-label="Notifikasi"
              className="relative rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>

            <Link href="/profile" className="flex items-center gap-2.5">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-extrabold leading-tight text-slate-800">
                  {profile.full_name}
                </p>
                <span
                  className={cn(
                    'inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                    isGuru
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-emerald-100 text-emerald-700'
                  )}
                >
                  {profile.role}
                </span>
              </div>
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="h-9 w-9 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 text-sm font-black text-white">
                  {profile.full_name.charAt(0).toUpperCase()}
                </div>
              )}
            </Link>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <div
              className="flex h-full w-72 flex-col justify-between bg-white p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-4 overflow-y-auto">
                <div className="flex items-center justify-between px-2">
                  <span className="font-black text-indigo-700">Menu KelasKita</span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="p-1 text-slate-500"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="space-y-1">{renderNavLinks(true)}</nav>
              </div>
              <form action={logoutAction} className="border-t border-slate-100 pt-3">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-50 py-2.5 text-xs font-bold text-rose-600"
                >
                  <LogOut className="h-4 w-4" />
                  Keluar
                </button>
              </form>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
