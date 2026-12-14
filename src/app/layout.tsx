import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/ui/ToastProvider';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'KelasKita LMS — Belajar Lebih Seru, Terukur, dan Interaktif',
  description:
    'Learning Management System interaktif untuk guru dan siswa dengan Video Pembelajaran, Tugas Bertahap minimal 85, Arena Quiz Game, dan Gamifikasi EXP.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-800 antialiased selection:bg-indigo-100 selection:text-indigo-800">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
