import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { PublicStudioPayload } from '@/types/studio';
import { AdminStudioView } from '@/components/admin/AdminStudioView';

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
  return {
    title: data
      ? `${data.company.name} — Кабинет владельца`
      : 'Кабинет владельца',
    robots: { index: false, follow: false },
  };
}

export default async function StudioAdminPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getStudioData(slug);
  if (!data) {
    notFound();
  }

  return <AdminStudioView initialCompany={data.company} />;
}
