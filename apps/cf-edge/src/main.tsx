import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpinnerGap } from '@phosphor-icons/react';
import { PublicStudioView } from '@/components/public/PublicStudioView';
import { AdminStudioView } from '@/components/admin/AdminStudioView';
import { getBrandThemeVars } from '@/lib/theme';
import Link from 'next/link';
import type { PublicStudioPayload } from '@/types/studio';

interface PublicStudioSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  address: string;
  logo_url: string;
  hero_image: string;
  primary_color: string;
  boxes_count: number;
}

function HomeShowcase() {
  const [studios, setStudios] = useState<PublicStudioSummary[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    document.title = 'Detailing PWA — Онлайн-запись в детейлинг-центры';
    fetch('/api/studios', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => setStudios(data))
      .catch(() => {
        setError(true);
        setStudios([]);
      });
  }, []);

  return (
    <div className="solvik-site relative min-h-screen bg-[#0B0D0C] text-[#F2F4F0] px-4 py-14 sm:px-6 sm:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(860px 480px at 80% 10%, rgba(34, 197, 94, 0.11) 0%, transparent 62%), radial-gradient(740px 460px at 16% 78%, rgba(239, 68, 68, 0.07) 0%, transparent 65%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 font-mono-tag text-[11px] uppercase tracking-wider text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Онлайн-запись в детейлинг-центры Алматы</span>
        </div>

        <h1
          className="mt-5 font-extrabold tracking-tight text-white leading-[1.05]"
          style={{ fontSize: 'clamp(30px, 6vw, 52px)', letterSpacing: '-0.03em' }}
        >
          Красивое авто — по записи
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base text-zinc-400 leading-relaxed">
          Выбирайте студию, сравнивайте услуги и записывайтесь в удобное время.
          Оформление автоматически подстраивается под фирменный стиль каждого
          детейлинг-центра.
        </p>

        {studios === null ? (
          <div className="mt-16 flex items-center justify-center">
            <SpinnerGap size={32} className="animate-spin text-emerald-400" />
          </div>
        ) : error || studios.length === 0 ? (
          <div className="mt-10 s-card p-8 text-center text-sm text-zinc-400">
            Не удалось загрузить список студий. Попробуйте обновить страницу.
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {studios.map((s) => {
              const vars = getBrandThemeVars(s.primary_color);
              return (
                <div
                  key={s.slug}
                  style={vars}
                  className="group relative overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#121615]/85 backdrop-blur-2xl flex flex-col justify-between shadow-2xl transition-transform duration-300 hover:-translate-y-1"
                >
                  <div className="relative h-44 w-full overflow-hidden">
                    <img
                      src={s.hero_image}
                      alt={s.name}
                      className="h-full w-full object-cover brightness-[0.65] transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121615] via-[#121615]/40 to-transparent" />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(280px 180px at 85% 15%, rgba(var(--s-accent-rgb), 0.28) 0%, transparent 70%)',
                      }}
                    />
                    <div className="absolute top-3.5 left-3.5 h-11 w-11 aspect-square overflow-hidden rounded-2xl border border-white/20 p-0 shadow-lg">
                      <img src={s.logo_url} alt={s.name} className="h-full w-full object-cover block" />
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-5">
                    <div>
                      <h2 className="text-xl font-extrabold text-white tracking-tight">{s.name}</h2>
                      <p className="mt-1.5 text-xs text-zinc-400 line-clamp-2 leading-relaxed">{s.description}</p>
                      <div className="mt-2.5 text-[11px] text-zinc-500">{s.address}</div>
                    </div>

                    <div className="flex flex-col gap-2 pt-2">
                      <Link href={`/c/${s.slug}`} className="s-btn-brand flex h-11 items-center justify-center text-xs">
                        Открыть сайт студии →
                      </Link>
                      <Link
                        href={`/c/${s.slug}/admin`}
                        className="liquid-tile flex h-10 items-center justify-center rounded-full text-xs font-semibold text-zinc-300 hover:text-white"
                      >
                        Кабинет владельца
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StudioRoute({ slug, isAdmin }: { slug: string; isAdmin: boolean }) {
  const [data, setData] = useState<PublicStudioPayload | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setData(null);
    setNotFound(false);

    fetch(`/api/studios/${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: PublicStudioPayload | null) => {
        if (!active) return;
        if (!json) {
          setNotFound(true);
          document.title = 'Студия не найдена';
          return;
        }
        setData(json);
        document.title = isAdmin
          ? `${json.company.name} — Кабинет владельца`
          : `${json.company.name} — Онлайн-расчет стоимости и запись`;
      })
      .catch(() => {
        if (active) setNotFound(true);
      });

    return () => {
      active = false;
    };
  }, [slug, isAdmin]);

  if (notFound) {
    return (
      <div className="solvik-site min-h-screen flex items-center justify-center bg-[#0B0D0C] p-6 text-center text-[#F2F4F0]">
        <div className="s-card max-w-md w-full p-8 space-y-4">
          <div className="font-mono-tag text-xs uppercase tracking-wider text-zinc-500">
            404 • Студия не найдена
          </div>
          <h1 className="text-2xl font-extrabold text-white">Детейлинг-центр не зарегистрирован</h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Проверьте правильность ссылки или выберите один из подключённых детейлинг-центров.
          </p>
          <Link href="/" className="s-btn-brand inline-flex h-11 items-center justify-center px-6 text-xs">
            К списку студий →
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="solvik-site min-h-screen flex flex-col items-center justify-center bg-[#0B0D0C] text-white">
        <SpinnerGap size={36} className="animate-spin text-emerald-400 mb-3" />
        <p className="font-mono-tag text-xs text-zinc-400">Загрузка студии...</p>
      </div>
    );
  }

  return isAdmin ? <AdminStudioView initialCompany={data.company} /> : <PublicStudioView initialData={data} />;
}

function RouterApp() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return <HomeShowcase />;

  const adminMatch = clean.match(/^\/c\/([^/]+)\/admin$/);
  if (adminMatch) return <StudioRoute slug={decodeURIComponent(adminMatch[1]!)} isAdmin={true} />;

  const studioMatch = clean.match(/^\/c\/([^/]+)$/);
  if (studioMatch) return <StudioRoute slug={decodeURIComponent(studioMatch[1]!)} isAdmin={false} />;

  return <HomeShowcase />;
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterApp />
  </React.StrictMode>,
);
