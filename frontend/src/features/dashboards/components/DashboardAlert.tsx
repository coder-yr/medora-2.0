import React from 'react';
import { AlertCircle, AlertTriangle, Info, CheckCircle2, X } from 'lucide-react';

interface DashboardAlertProps {
  type?: 'warning' | 'danger' | 'info' | 'success';
  title: string;
  message: string;
  actionText?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

const stylesMap = {
  warning: { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309', icon: AlertTriangle, iconColor: '#D97706' },
  danger: { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C', icon: AlertCircle, iconColor: '#DC2626' },
  info: { bg: '#F0F9FF', border: '#BAE6FD', text: '#0369A1', icon: Info, iconColor: '#0369A1' },
  success: { bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D', icon: CheckCircle2, iconColor: '#15803D' },
};

export const DashboardAlert: React.FC<DashboardAlertProps> = ({
  type = 'warning',
  title,
  message,
  actionText,
  onAction,
  onDismiss,
}) => {
  const current = stylesMap[type] || stylesMap.warning;
  const Icon = current.icon;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        padding: '12px 16px',
        borderRadius: 10,
        background: current.bg,
        border: `1px solid ${current.border}`,
        color: current.text,
        fontSize: 13,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
        <Icon size={18} style={{ color: current.iconColor, flexShrink: 0 }} />
        <div>
          <strong style={{ fontWeight: 700, marginRight: 6 }}>{title}</strong>
          <span>{message}</span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {actionText && onAction && (
          <button
            onClick={onAction}
            style={{
              background: 'transparent',
              border: `1px solid ${current.iconColor}`,
              color: current.text,
              fontSize: 11.5,
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            {actionText}
          </button>
        )}
        {onDismiss && (
          <button
            onClick={onDismiss}
            style={{
              background: 'none',
              border: 'none',
              color: current.text,
              cursor: 'pointer',
              padding: 2,
            }}
            title="Dismiss alert"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
};

