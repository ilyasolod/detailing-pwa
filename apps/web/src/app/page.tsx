import Link from 'next/link';
import { getBrandThemeVars } from '@/lib/theme';

const API_BASE = process.env.INTERNAL_API_ORIGIN || 'http://127.0.0.1:4000';

async function fetchStudios() {
  try {
    const res = await fetch(`${API_BASE}/api/studios`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    return (await res.json()) as Array<{
      id: string;
      slug: string;
      name: string;
      description: string;
      address: string;
      logo_url: string;
      hero_image: string;
      primary_color: string;
      boxes_count: number;
    }>;
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const studios = await fetchStudios();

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
          style={{
            fontSize: 'clamp(30px, 6vw, 52px)',
            letterSpacing: '-0.03em',
          }}
        >
          Красивое авто — по записи
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base text-zinc-400 leading-relaxed">
          Выбирайте студию, сравнивайте услуги и записывайтесь в удобное время.
          Оформление автоматически подстраивается под фирменный стиль каждого
          детейлинг-центра.
        </p>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
          {studios.map((s) => {
            const vars = getBrandThemeVars(s.primary_color);
            return (
              <div
                key={s.slug}
                style={vars}
                className="group relative overflow-hidden rounded-[26px] border border-white/[0.12] bg-[#121615]/85 backdrop-blur-2xl flex flex-col justify-between shadow-2xl transition-transform duration-300 hover:-translate-y-1"
              >
                {/* Hero Banner with dynamic brand glow */}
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
                    <img
                      src={s.logo_url}
                      alt={s.name}
                      className="h-full w-full object-cover block"
                    />
                  </div>

                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <h2 className="text-xl font-extrabold text-white tracking-tight">
                      {s.name}
                    </h2>
                    <p className="mt-1.5 text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                      {s.description}
                    </p>
                    <div className="mt-2.5 text-[11px] text-zinc-500">
                      {s.address}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    <Link
                      href={`/c/${s.slug}`}
                      className="s-btn-brand flex h-11 items-center justify-center text-xs"
                    >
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
      </div>
    </div>
  );
}
