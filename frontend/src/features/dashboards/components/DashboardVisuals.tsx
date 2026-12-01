import React from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';

/**
 * Horizontal progress bar with clinical slate track and explicit color + numeric clarity.
 */
export const ProgressBar: React.FC<{
  value: number;
  max?: number;
  color?: string;
  height?: number;
  label?: string;
  sublabel?: string;
}> = ({ value, max = 100, color = '#0F766E', height = 8, label, sublabel }) => {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  return (
    <div style={{ width: '100%' }}>
      {(label || sublabel) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 6,
            gap: 8,
            fontSize: 12,
          }}
        >
          {label && <span style={{ fontWeight: 600, color: '#334155' }}>{label}</span>}
          {sublabel && (
            <span className="tabular-nums" style={{ fontWeight: 700, color: '#0F172A' }}>
              {sublabel}
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{
          width: '100%',
          height,
          background: '#E2E8F0',
          borderRadius: 9999,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: color,
            borderRadius: 9999,
            transition: 'width 0.3s ease',
          }}
        />
      </div>
    </div>
  );
};

/**
 * Segmented multi-part horizontal bar for capacity / status composition.
 */
export const SegmentedBar: React.FC<{
  segments: Array<{
    key: string;
    label: string;
    value: number;
    color: string;
  }>;
  height?: number;
}> = ({ segments, height = 10 }) => {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          width: '100%',
          height,
          borderRadius: 9999,
          overflow: 'hidden',
          background: '#E2E8F0',
          gap: total > 0 ? 2 : 0,
        }}
      >
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((seg) => (
              <div
                key={seg.key}
                title={`${seg.label}: ${seg.value}`}
                style={{
                  width: `${(seg.value / total) * 100}%`,
                  height: '100%',
                  background: seg.color,
                }}
              />
            ))}
      </div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px 16px',
          marginTop: 10,
        }}
      >
        {segments.map((seg) => (
          <div
            key={seg.key}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: '#475569',
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 9999,
                background: seg.color,
                flexShrink: 0,
              }}
            />
            <span>{seg.label}:</span>
            <strong className="tabular-nums" style={{ color: '#0F172A' }}>
              {seg.value}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Crisp SVG ring gauge for completion / occupancy ratios.
 */
export const RingGauge: React.FC<{
  percentage: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  centerText?: string;
}> = ({
  percentage,
  size = 84,
  strokeWidth = 8,
  color = '#0F766E',
  label,
  centerText,
}) => {
  const safePct = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safePct / 100) * circumference;

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.35s ease' }}
          />
        </svg>
        <div
          className="tabular-nums"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size >= 80 ? 17 : 13,
            fontWeight: 800,
            color: '#0F172A',
          }}
        >
          {centerText ?? `${safePct}%`}
        </div>
      </div>
      {label && (
        <span style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', maxWidth: 110 }}>
          {label}
        </span>
      )}
    </div>
  );
};

/**
 * Compact action list row with subtle icon, label, sublabel, and chevron.
 */
export const QuickActionRow: React.FC<{
  icon: LucideIcon;
  label: string;
  description?: string;
  onClick: () => void;
  tone?: 'teal' | 'info' | 'success' | 'warning' | 'slate';
}> = ({ icon: Icon, label, description, onClick, tone = 'teal' }) => {
  const toneStyles: Record<string, { bg: string; fg: string }> = {
    teal: { bg: '#F0FDFA', fg: '#0F766E' },
    info: { bg: '#F0F9FF', fg: '#0369A1' },
    success: { bg: '#F0FDF4', fg: '#15803D' },
    warning: { bg: '#FFFBEB', fg: '#D97706' },
    slate: { bg: '#F1F5F9', fg: '#475569' },
  };
  const current = toneStyles[tone] || toneStyles.teal;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 bg-white hover:border-teal-700 hover:bg-teal-50/40 text-left transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: current.bg,
            color: current.fg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-slate-900 truncate">{label}</div>
          {description && (
            <div className="text-[11.5px] text-slate-500 truncate">{description}</div>
          )}
        </div>
      </div>
      <ChevronRight size={15} className="text-slate-400 shrink-0" />
    </button>
  );
};
