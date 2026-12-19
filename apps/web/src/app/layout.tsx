import type { Metadata, Viewport } from 'next';
import { Manrope, Urbanist } from 'next/font/google';
import { PwaRegister } from '@/components/PwaRegister';
import './globals.css';

const urbanist = Urbanist({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-urbanist',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  ),
  title: 'Detailing PWA — Онлайн-запись в детейлинг-центры',
  description:
    'Онлайн-расчёт стоимости и запись в детейлинг-центры Алматы: выберите услуги, удобное время и отправьте заявку.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/favicon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#111513',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" className={`${urbanist.variable} ${manrope.variable}`}>
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
