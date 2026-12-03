import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Stethoscope, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { token, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        background: '#f8fafc',
      }}>
        <div style={{
          width: 52,
          height: 52,
          borderRadius: 12,
          background: 'var(--primary-soft)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--primary)',
        }}>
          <Stethoscope size={28} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-main)', fontWeight: 600, fontSize: 15 }}>
          <Loader2 className="animate-spin" size={18} style={{ color: 'var(--primary)' }} />
          <span>Restoring verified hospital session...</span>
        </div>
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

interface RequirePermissionProps {
  permission: string;
  children: React.ReactNode;
}

export const RequirePermission: React.FC<RequirePermissionProps> = ({ permission, children }) => {
  const { userPermissions, userRole } = useAuth();
  const navigate = useNavigate();

  const hasAccess =
    userRole === 'Super Admin' ||
    userPermissions.map((p) => p.toLowerCase()).includes(permission.toLowerCase());

  if (!hasAccess) {
    return (
      <div style={{
        maxWidth: 560,
        margin: '60px auto',
        padding: 32,
        borderRadius: 16,
        background: '#ffffff',
        border: '1px solid #fee2e2',
        boxShadow: '0 10px 25px -5px rgba(239, 68, 68, 0.08)',
        textAlign: 'center',
      }}>
        <div style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: '#fef2f2',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#dc2626',
          margin: '0 auto 16px',
        }}>
          <ShieldAlert size={30} />
        </div>

        <h3 style={{ margin: '0 0 8px 0', fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
          Access Restricted
        </h3>
        <p style={{ margin: '0 0 16px 0', fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
          Your active hospital staff role (<strong>{userRole}</strong>) does not have the required security authorization to access this workspace.
        </p>

        <div style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 8,
          padding: '10px 14px',
          fontSize: 12.5,
          color: '#475569',
          marginBottom: 24,
          fontFamily: 'monospace',
          display: 'inline-block',
        }}>
          Required Grant: <code>{permission}</code>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 18px', fontSize: 13 }}
          >
            <ArrowLeft size={16} /> Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

interface RequireEntitlementProps {
  module: string;
  label?: string;
  children: React.ReactNode;
}

export const RequireEntitlement: React.FC<RequireEntitlementProps> = ({
  module,
  label,
  children,
}) => {
  const { hasModule, organizationEdition, authLoading } = useAuth();
  const navigate = useNavigate();

  if (authLoading) {
    return null;
  }

  if (!hasModule(module)) {
    return (
      <div style={{
        maxWidth: 560,
        margin: '60px auto',
        padding: 32,
        borderRadius: 12,
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        textAlign: 'center',
      }}>
        <div style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: '#f0fdfa',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#0f766e',
          margin: '0 auto 16px',
        }}>
          <ShieldAlert size={28} />
        </div>
        <h3 style={{ margin: '0 0 8px 0', fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
          Module Not Enabled for This {organizationEdition === 'CLINIC' ? 'Clinic' : 'Organization'}
        </h3>
        <p style={{ margin: '0 0 16px 0', fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>
          {label ? `${label} (` : 'This workspace ('}
          <code>{module}</code>
          {label ? ')' : ')'} is not included in your active {organizationEdition} configuration.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 18px', fontSize: 13 }}
          >
            <ArrowLeft size={16} /> Back to Today Workspace
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export const RequireSuperAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userRole } = useAuth();
  const navigate = useNavigate();

  if (userRole !== 'Super Admin') {
    return (
      <div style={{
        maxWidth: 560,
        margin: '60px auto',
        padding: 32,
        borderRadius: 12,
        background: 'var(--bg-card)',
        border: '1px solid #fecaca',
        textAlign: 'center',
      }}>
        <div style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: 'var(--danger-soft)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--danger)',
          margin: '0 auto 16px',
        }}>
          <ShieldAlert size={30} />
        </div>
        <h3 style={{ margin: '0 0 8px 0', fontSize: 20, fontWeight: 700, color: 'var(--text-main)' }}>
          Platform Owner Authorization Required
        </h3>
        <p style={{ margin: '0 0 16px 0', fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          This workspace is strictly reserved for the designated Platform Super Administrator. Organization and Hospital Administrators cannot access platform-level governance.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 18px', fontSize: 13 }}
          >
            <ArrowLeft size={16} /> Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
