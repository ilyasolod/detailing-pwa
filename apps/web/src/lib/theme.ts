import type React from 'react';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) {
    return { r: 34, g: 197, b: 94 }; // Default Boston emerald green
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const [rn, gn, bn] = [r / 255, g / 255, b / 255].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
  );
  return (rn ?? 0) * 0.2126 + (gn ?? 0) * 0.7152 + (bn ?? 0) * 0.0722;
}

/**
 * Generates dynamic CSS custom properties so the entire Solvik / Dark Liquid Glass
 * template (ambient gradients, glowing buttons, badges, checkboxes, focus halos)
 * adapts seamlessly to each detailing studio's official logo color.
 */
export function getBrandThemeVars(primaryHex?: string): React.CSSProperties {
  const hex =
    primaryHex && /^#[0-9A-Fa-f]{6}$/.test(primaryHex)
      ? primaryHex
      : '#22C55E';
  const { r, g, b } = hexToRgb(hex);
  const lum = getRelativeLuminance(hex);

  // Automatic WCAG AA contrast ink on top of brand button
  const onAccent = lum > 0.34 ? '#0B0E0C' : '#FFFFFF';

  // Slightly brighter hover tint
  const hoverHex = rgbToHex(
    r + (255 - r) * 0.18,
    g + (255 - g) * 0.18,
    b + (255 - b) * 0.18,
  );

  // Soft readable tint for text labels on #0B0C0D dark glass
  const softTextHex =
    lum > 0.45
      ? hex
      : rgbToHex(
          r + (255 - r) * 0.42,
          g + (255 - g) * 0.42,
          b + (255 - b) * 0.42,
        );

  return {
    ['--s-accent' as string]: hex,
    ['--s-accent-hover' as string]: hoverHex,
    ['--s-accent-rgb' as string]: `${r}, ${g}, ${b}`,
    ['--s-on-accent' as string]: onAccent,
    ['--s-accent-text' as string]: softTextHex,
  } as React.CSSProperties;
}
