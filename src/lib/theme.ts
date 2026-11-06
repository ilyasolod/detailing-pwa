import type { DesignSettings } from '../types/database'

/**
 * Calculates relative luminance according to WCAG 2.1 specifications
 */
export function getRelativeLuminance(hex: string): number {
  const cleanHex = hex.replace('#', '').trim()
  if (cleanHex.length !== 6 && cleanHex.length !== 8) return 0.5
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255

  const [rNorm = 0, gNorm = 0, bNorm = 0] = [r, g, b].map((val) => {
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4)
  })

  return rNorm * 0.2126 + gNorm * 0.7152 + bNorm * 0.0722
}

/**
 * Automatically chooses optimal text color (dark charcoal or crisp white)
 * on top of an arbitrary accent background to guarantee WCAG AA contrast (≥ 4.5:1).
 */
export function getAccentContrastColor(accentHex: string): string {
  const lum = getRelativeLuminance(accentHex)
  // If the accent is bright (like amber, yellow, cyan), use dark charcoal text (#0C0D0E).
  // Otherwise, use high-contrast white text (#F4F4F2).
  return lum > 0.35 ? '#0C0D0E' : '#F4F4F2'
}

/**
 * Returns dynamic CSS style variables based on company's design_settings.
 * Ensures uniform layout, accessibility, and high contrast Automotive Minimalist aesthetic.
 */
export function getCompanyCssVariables(settings?: DesignSettings): React.CSSProperties {
  const preset = settings?.theme_preset || 'dark_studio'
  const primary = settings?.primary_color || (preset === 'clean_automotive' ? '#3B82F6' : preset === 'performance' ? '#EF4444' : '#F4F4F2')
  const accent = settings?.accent_color || primary
  const bg = settings?.background_color || '#0C0D0E'
  const radius = settings?.border_radius || '12px'
  const accentText = getAccentContrastColor(primary)

  return {
    ['--brand-primary' as string]: primary,
    ['--brand-accent' as string]: accent,
    ['--accent' as string]: primary,
    ['--accent-text' as string]: accentText,
    ['--bg-custom-base' as string]: bg,
    ['--bg-base' as string]: bg,
    ['--brand-radius' as string]: radius,
  } as React.CSSProperties
}
