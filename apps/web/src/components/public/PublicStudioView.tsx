'use client';

import React, { useEffect, useState } from 'react';
import type { Booking, PublicStudioPayload } from '@/types/studio';
import { getBrandThemeVars } from '@/lib/theme';
import type { BodyClass, SegmentClass } from '@/lib/carClassifier';
import { PublicHeader } from './PublicHeader';
import { HeroBlock } from './HeroBlock';
import { PortfolioBlock } from './PortfolioBlock';
import { ServicesBlock } from './ServicesBlock';
import { BookingFormBlock } from './BookingFormBlock';
import { BookingSuccessModal } from './BookingSuccessModal';
import { FooterBlock } from './FooterBlock';

interface PublicStudioViewProps {
  initialData: PublicStudioPayload;
}

export const PublicStudioView: React.FC<PublicStudioViewProps> = ({
  initialData,
}) => {
  const { company, services, gallery_photos, weekly_schedule } = initialData;

  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(() =>
    services[0] ? [services[0].id] : [],
  );
  const [selectedBodyType, setSelectedBodyType] = useState<BodyClass>('sedan');
  const [selectedSegmentType, setSelectedSegmentType] =
    useState<SegmentClass>('standard');
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [isBookingVisible, setIsBookingVisible] = useState<boolean>(false);

  // Softly normalize dirty URLs (e.g. /c/Boston%20Detailing -> /c/boston-detailing)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const expectedPath = `/c/${company.slug}`;
    if (window.location.pathname !== expectedPath) {
      window.history.replaceState(
        null,
        '',
        expectedPath + window.location.search + window.location.hash,
      );
    }
  }, [company.slug]);

  // Hide floating calculation bar smoothly when #booking-section enters viewport
  useEffect(() => {
    const el = document.getElementById('booking-section');
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        setIsBookingVisible(
          entry.isIntersecting || entry.boundingClientRect.top < 0,
        );
      },
      { threshold: 0.08 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleToggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId],
    );
  };

  const handleScrollToServices = () => {
    document
      .getElementById('services-section')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleScrollToBooking = () => {
    document
      .getElementById('booking-section')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  const brandVars = getBrandThemeVars(company.design_settings?.primary_color);

  return (
    <div
      style={brandVars}
      className="solvik-site relative min-h-screen bg-[#0B0D0C] text-[#F2F4F0] flex flex-col antialiased"
    >
      {/* Dynamic Ambient Brand Gradient Glow matched to Company Logo Color */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(960px 560px at 82% 8%, rgba(var(--s-accent-rgb), 0.10) 0%, transparent 64%), radial-gradient(820px 540px at 14% 72%, rgba(var(--s-accent-rgb), 0.065) 0%, transparent 66%)',
        }}
      />

      <PublicHeader
        company={company}
        onScrollToBooking={handleScrollToBooking}
      />

      <main className="relative z-10 flex-1">
        <HeroBlock
          company={company}
          onScrollToServices={handleScrollToServices}
          onScrollToBooking={handleScrollToBooking}
        />

        <PortfolioBlock photos={gallery_photos} />

        <ServicesBlock
          company={company}
          services={services}
          selectedServiceIds={selectedServiceIds}
          selectedBodyType={selectedBodyType}
          selectedSegmentType={selectedSegmentType}
          onSelectBodyType={setSelectedBodyType}
          onSelectSegmentType={setSelectedSegmentType}
          onToggleService={handleToggleService}
          onProceedToBooking={handleScrollToBooking}
          isBookingVisible={isBookingVisible}
        />

        <BookingFormBlock
          company={company}
          services={services}
          selectedServiceIds={selectedServiceIds}
          selectedBodyType={selectedBodyType}
          selectedSegmentType={selectedSegmentType}
          onSelectBodyType={setSelectedBodyType}
          onSelectSegmentType={setSelectedSegmentType}
          onBookingCreated={setCreatedBooking}
        />
      </main>

      <div className="relative z-10">
        <FooterBlock company={company} schedule={weekly_schedule} />
      </div>

      {createdBooking && (
        <BookingSuccessModal
          company={company}
          booking={createdBooking}
          onClose={() => setCreatedBooking(null)}
        />
      )}
    </div>
  );
};
