import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  Building2,
  Users,
  Settings,
  Activity,
  Layers,
  FileText,
  Bell,
  IndianRupee,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { ProgressBar, QuickActionRow } from '../components/DashboardVisuals';

interface BranchComparisonItem {
  branchId: string;
  branchName: string;
  branchCode: string;
  address?: string;
  appointmentCount?: number;
  appointmentsCount?: number;
  admissionCount?: number;
  admissionsCount?: number;
  grossRevenue?: number;
  netRevenue?: number | null;
}

interface OperationalAlertItem {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  message: string;
  count: number;
  actionRoute: string;
}

interface ExecutiveOverviewData {
  period: string;
  patients: { totalRegistered: number; newInPeriod: number };
  appointments: { total: number; completed: number; completionRatePercent: number };
  inpatient: { activeAdmissions: number; totalBeds: number; occupiedBeds: number; occupancyRatePercent: number };
  financial?: {
    recognizedRevenue: number;
    cashCollections: number;
    nonCashCollections: number;
    accountsReceivable: number;
  } | null;
  notifications: { deadLetterJobs: number; queueStatus: string };
  generatedAt: string;
}

export const SuperAdminDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userRole } = useAuth();
  const navigate = useNavigate();

  const [period, setPeriod] = useState<'today' | 'yesterday' | 'last7Days' | 'last30Days' | 'currentMonth'>(
    'today',
  );
  const [overview, setOverview] = useState<ExecutiveOverviewData | null>(null);
  const [branchComparison, setBranchComparison] = useState<BranchComparisonItem[]>([]);
  const [alerts, setAlerts] = useState<OperationalAlertItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const fetchGlobalData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [overviewRes, branchRes, alertsRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/dashboard/overview?period=${period}`, { headers })
          .then((res) => res.json())
          .catch(() => ({ success: false, data: null })),
        fetch(`${apiBaseUrl}/api/v1/dashboard/branch-comparison?period=${period}`, { headers })
          .then((res) => res.json())
          .catch(() => ({ success: false, data: { branches: [] } })),
        fetch(`${apiBaseUrl}/api/v1/dashboard/operational-alerts`, { headers })
          .then((res) => res.json())
          .catch(() => ({ success: false, data: [] })),
      ]);

      if (overviewRes.success && overviewRes.data) {
        setOverview(overviewRes.data);
      }

      if (branchRes.success && Array.isArray(branchRes.data?.branches)) {
        setBranchComparison(branchRes.data.branches);
      }

      if (alertsRes.success && Array.isArray(alertsRes.data?.alerts)) {
        setAlerts(alertsRes.data.alerts);
      } else if (Array.isArray(alertsRes.data)) {
        setAlerts(alertsRes.data);
      }
    } catch {
      setError('Unable to communicate with the global hospital governance service.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl, period]);

  useEffect(() => {
    fetchGlobalData();
  }, [fetchGlobalData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchGlobalData();
  };

  const totalNetworkRevenue = branchComparison.reduce(
    (acc, b) => acc + Number(b.netRevenue ?? b.grossRevenue ?? 0),
    0,
  );
  const totalNetworkAppointments = branchComparison.reduce(
    (acc, b) => acc + Number(b.appointmentsCount ?? b.appointmentCount ?? 0),
    0,
  );
  const totalNetworkAdmissions = branchComparison.reduce(
    (acc, b) => acc + Number(b.admissionsCount ?? b.admissionCount ?? 0),
    0,
  );

  const maxBranchRevenue = useMemo(
    () =>
      Math.max(
        1,
        ...branchComparison.map((b) => Number(b.grossRevenue ?? b.netRevenue ?? 0)),
      ),
    [branchComparison],
  );

  const queueStatus = overview?.notifications?.queueStatus || 'HEALTHY';
  const deadLetters = overview?.notifications?.deadLetterJobs || 0;

  return (
    <div className="flex flex-col gap-5 pb-8">
      <DashboardHeader
        title="Network Governance & Multi-Campus Control"
        subtitle="Cross-branch clinical performance, consolidated financials, background queue health, and governance"
        userName={currentUser?.name}
        userRole={userRole}
        branchName="Global Governance"
        branchCode="GLOBAL"
        icon={Shield}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Audit Period:</span>
            <select
              className="form-select"
              style={{ width: 'auto', minHeight: 36, padding: '4px 10px', fontSize: 12.5, fontWeight: 600 }}
              value={period}
              onChange={(e) => setPeriod(e.target.value as any)}
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="last7Days">Last 7 Days</option>
              <option value="last30Days">Last 30 Days</option>
              <option value="currentMonth">Current Month</option>
            </select>
          </div>
        }
      />

      {error && <DashboardErrorState message={error} onRetry={fetchGlobalData} />}

      {alerts.length > 0 && (
        <div className="flex flex-col gap-2">
          {alerts.slice(0, 3).map((alert) => (
            <DashboardAlert
              key={alert.id}
              type={alert.severity === 'CRITICAL' ? 'danger' : 'warning'}
              title={`[Global Governance] ${alert.title}`}
              message={alert.message}
              actionText="Investigate"
              onAction={() => alert.actionRoute && navigate(alert.actionRoute)}
            />
          ))}
        </div>
      )}

      {/* Unified 4-Pillar Global Executive Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <button
          type="button"
          onClick={() => navigate('/patients')}
          className="px-4 py-2 text-left hover:bg-slate-50 rounded-lg transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Network Patient Index</span>
            <Users size={15} className="text-teal-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {loading && !overview ? '—' : overview?.patients?.totalRegistered?.toLocaleString() || '0'}
          </div>
          <div className="text-[11.5px] text-teal-700 font-semibold mt-0.5 tabular-nums">
            +{overview?.patients?.newInPeriod || 0} registered ({period})
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/accounting')}
          className="px-4 py-2 text-left hover:bg-slate-50 rounded-lg transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Consolidated Revenue</span>
            <IndianRupee size={15} className="text-emerald-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            ₹{(overview?.financial?.recognizedRevenue || totalNetworkRevenue || 0).toLocaleString()}
          </div>
          <div className="text-[11.5px] text-slate-500 mt-0.5 tabular-nums">
            Across {branchComparison.length > 0 ? branchComparison.length : 2} campuses
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/appointments')}
          className="px-4 py-2 text-left hover:bg-slate-50 rounded-lg transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Outpatient Throughput</span>
            <Activity size={15} className="text-sky-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {overview?.appointments?.total || totalNetworkAppointments || 0}
          </div>
          <div className="text-[11.5px] text-sky-700 font-semibold mt-0.5 tabular-nums">
            {overview?.appointments?.completionRatePercent ?? 100}% clinical completion
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/inpatient')}
          className="px-4 py-2 text-left hover:bg-slate-50 rounded-lg transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Global IPD Occupancy</span>
            <Layers size={15} className="text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {overview?.inpatient?.activeAdmissions || totalNetworkAdmissions || 0}{' '}
            <span className="text-sm font-semibold text-slate-500">inpatients</span>
          </div>
          <div className="text-[11.5px] text-amber-700 font-semibold mt-0.5 tabular-nums">
            {overview?.inpatient?.occupancyRatePercent ?? 0}% bed utilization
          </div>
        </button>
      </div>

      {/* Main Split: 8 Col Multi-Branch Comparative League / 4 Col Infrastructure & Governance */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8">
          <DashboardSection
            title="Multi-Campus Comparative League Table"
            subtitle="Clinical volume and relative revenue benchmark across active campuses"
            icon={Building2}
            badge={`${branchComparison.length} branches`}
            noPadding
            action={
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="btn btn-secondary btn-sm"
              >
                <Settings size={13} />
                <span>Manage Branches</span>
              </button>
            }
          >
            {branchComparison.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No branch comparison data recorded for period: {period}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Campus Branch</th>
                      <th>Code</th>
                      <th style={{ textAlign: 'right' }}>Visits</th>
                      <th style={{ textAlign: 'right' }}>IPD</th>
                      <th>Relative Gross Billing</th>
                      <th style={{ textAlign: 'right' }}>Net Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {branchComparison.map((b) => {
                      const appts = Number(b.appointmentsCount ?? b.appointmentCount ?? 0);
                      const adms = Number(b.admissionsCount ?? b.admissionCount ?? 0);
                      const grossRev = Number(b.grossRevenue ?? b.netRevenue ?? 0);
                      const netRev = Number(b.netRevenue ?? 0);

                      return (
                        <tr key={b.branchId}>
                          <td>
                            <div className="font-semibold text-slate-900">{b.branchName}</div>
                            {b.address && (
                              <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {b.address}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className="badge badge-neutral">{b.branchCode}</span>
                          </td>
                          <td className="text-right font-semibold tabular-nums">
                            {appts.toLocaleString()}
                          </td>
                          <td className="text-right font-semibold tabular-nums">
                            {adms.toLocaleString()}
                          </td>
                          <td className="min-w-[170px]">
                            <ProgressBar
                              value={grossRev}
                              max={maxBranchRevenue}
                              sublabel={`₹${grossRev.toLocaleString()}`}
                              color="#0F766E"
                              height={7}
                            />
                          </td>
                          <td className="text-right font-bold text-emerald-700 tabular-nums">
                            ₹{netRev.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </DashboardSection>
        </div>

        {/* Right 4 Cols: Platform Queue Health & Governance Shortcuts */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                System Job &amp; Delivery Health
              </span>
              <span className={`badge ${deadLetters > 0 ? 'badge-warning' : 'badge-success'}`}>
                {queueStatus}
              </span>
            </div>
            <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-600">Dead-Letter Notification Jobs</span>
              <strong className={deadLetters > 0 ? 'text-red-600' : 'text-slate-900'}>
                {deadLetters}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="btn btn-secondary w-full mt-3"
              style={{ fontSize: 12.5 }}
            >
              Inspect Delivery Outbox
            </button>
          </div>

          <DashboardSection title="Global Governance Controls" icon={Shield}>
            <div className="flex flex-col gap-2">
              <QuickActionRow
                icon={Building2}
                label="Hospital Settings & Branches"
                description="Multi-campus configuration & branding"
                onClick={() => navigate('/settings')}
                tone="teal"
              />
              <QuickActionRow
                icon={Users}
                label="Staff & Workforce Directory"
                description="Manage system-wide employee assignments"
                onClick={() => navigate('/staff')}
                tone="info"
              />
              <QuickActionRow
                icon={FileText}
                label="General Accounting & COA"
                description="Consolidated ledger & trial balance"
                onClick={() => navigate('/accounting')}
                tone="success"
              />
              <QuickActionRow
                icon={Bell}
                label="Notification System Engine"
                description="Monitor SMS/email templates & retries"
                onClick={() => navigate('/notifications')}
                tone="warning"
              />
            </div>
          </DashboardSection>
        </div>
      </div>
    </div>
  );
};
