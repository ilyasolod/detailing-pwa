import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { PublicStudioPayload } from '@/types/studio';
import { PublicStudioView } from '@/components/public/PublicStudioView';

const API_BASE = process.env.INTERNAL_API_ORIGIN || 'http://127.0.0.1:4000';

async function getStudioData(slug: string): Promise<PublicStudioPayload | null> {
  try {
    const res = await fetch(
      `${API_BASE}/api/studios/${encodeURIComponent(slug)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return null;
    return (await res.json()) as PublicStudioPayload;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getStudioData(slug);
  if (!data) {
    return { title: 'Студия не найдена — Detailing PWA' };
  }

  const { company } = data;
  const hero =
    company.design_settings?.hero_image ||
    `/clients/${company.slug}/photos/hero.webp`;

  return {
    title: `${company.name} — Онлайн-расчет стоимости и запись`,
    description: company.description,
    openGraph: {
      title: `${company.name} — Онлайн-расчет стоимости и запись`,
      description: company.description,
      images: [hero],
      type: 'website',
    },
  };
}

export default async function StudioPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getStudioData(slug);

  if (!data) {
    notFound();
  }

  return <PublicStudioView initialData={data} />;
}
