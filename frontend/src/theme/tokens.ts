/**
 * Medora 2.0 — Centralized Light Clinical Teal & Slate Design Tokens
 * Single source of truth for JavaScript/TypeScript consumers (charts, badges, inline styles).
 */

export const MEDORA_COLORS = {
  background: '#F8FAFC',
  foreground: '#0F172A',
  surface: '#FFFFFF',
  primary: '#0F766E',
  primaryHover: '#115E59',
  primarySoft: '#F0FDFA',
  primaryTint: '#CCFBF1',
  secondary: '#F1F5F9',
  mutedText: '#475569',
  subtleText: '#64748B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  error: '#DC2626',
  errorSoft: '#FEE2E2',
  info: '#0369A1',
  infoSoft: '#E0F2FE',
} as const;

export const MEDORA_RADII = {
  card: 12,
  control: 8,
  pill: 9999,
} as const;

export const MEDORA_CHART_PALETTE = [
  MEDORA_COLORS.primary,
  MEDORA_COLORS.info,
  MEDORA_COLORS.success,
  MEDORA_COLORS.warning,
  MEDORA_COLORS.error,
  MEDORA_COLORS.mutedText,
] as const;

export const MEDORA_CSS_VARS = {
  bgMain: 'var(--bg-main)',
  bgCard: 'var(--bg-card)',
  bgSubtle: 'var(--bg-subtle)',
  textMain: 'var(--text-main)',
  textMuted: 'var(--text-muted)',
  borderColor: 'var(--border-color)',
  primary: 'var(--primary)',
  primaryHover: 'var(--primary-hover)',
  primarySoft: 'var(--primary-soft)',
  primaryLight: 'var(--primary-light)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  danger: 'var(--danger)',
  info: 'var(--info)',
} as const;
