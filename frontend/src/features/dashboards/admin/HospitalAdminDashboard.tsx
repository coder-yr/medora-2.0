import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Calendar,
  Stethoscope,
  BedDouble,
  CreditCard,
  Building2,
  Boxes,
  Microscope,
  UserCheck,
  Settings,
  Radio,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { ProgressBar, RingGauge, QuickActionRow } from '../components/DashboardVisuals';

interface ExecutiveOverviewData {
  period: string;
  dateRange: { start: string; end: string };
  branchScope: string;
  patients: { totalRegistered: number; newInPeriod: number };
  appointments: {
    total: number;
    completed: number;
    cancelled: number;
    completionRatePercent: number;
    consultationsCompleted: number;
  };
  inpatient: {
    activeAdmissions: number;
    totalBeds: number;
    occupiedBeds: number;
    occupancyRatePercent: number;
  };
  pharmacy: { lowStockMedicines: number; nearExpiryBatches: number };
  diagnostics: { pendingLabOrders: number; pendingRadiologyStudies: number };
  financial?: {
    recognizedRevenue: number;
    cashCollections: number;
    nonCashCollections: number;
    accountsReceivable: number;
    openOrPendingShifts: number;
  } | null;
  notifications: { deadLetterJobs: number; queueStatus: string };
  generatedAt: string;
}

interface OperationalAlertItem {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  message: string;
  count: number;
  actionRoute: string;
}

export const HospitalAdminDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userRole, userBranches, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [period, setPeriod] = useState<'today' | 'yesterday' | 'last7Days' | 'last30Days' | 'currentMonth'>(
    'today',
  );
  const [overview, setOverview] = useState<ExecutiveOverviewData | null>(null);
  const [alerts, setAlerts] = useState<OperationalAlertItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchDashboardData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const overviewUrl = new URL(`${apiBaseUrl}/api/v1/dashboard/overview`);
      overviewUrl.searchParams.set('period', period);
      if (activeBranchId) overviewUrl.searchParams.set('branchId', activeBranchId);

      const [overviewRes, alertsRes] = await Promise.all([
        fetch(overviewUrl.toString(), { headers }).then((res) => res.json()),
        fetch(`${apiBaseUrl}/api/v1/dashboard/operational-alerts`, { headers })
          .then((res) => res.json())
          .catch(() => ({ success: false, data: [] })),
      ]);

      if (overviewRes.success && overviewRes.data) {
        setOverview(overviewRes.data);
      } else {
        setError(
          overviewRes.error?.message ||
            overviewRes.message ||
            'Failed to retrieve hospital operational overview.',
        );
      }

      if (alertsRes.success && Array.isArray(alertsRes.data?.alerts)) {
        setAlerts(alertsRes.data.alerts);
      } else if (Array.isArray(alertsRes.data)) {
        setAlerts(alertsRes.data);
      }
    } catch {
      setError('Unable to communicate with the hospital analytics service.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl, period, activeBranchId]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  const totalBeds = overview?.inpatient?.totalBeds ?? 0;
  const occupiedBeds = overview?.inpatient?.occupiedBeds ?? 0;
  const availableBeds = Math.max(0, totalBeds - occupiedBeds);
  const occupancyPct = overview?.inpatient?.occupancyRatePercent ?? 0;
  const completionPct = overview?.appointments?.completionRatePercent ?? 0;

  return (
    <div className="flex flex-col gap-5 pb-8">
      <DashboardHeader
        title="Facility Operations Control Center"
        subtitle="Branch-scoped outpatient flow, inpatient bed utilization, financial collections, and ancillary risk"
        userName={currentUser?.name}
        userRole={userRole}
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={Building2}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Period:</span>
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

      {/* Campus Scope Bar */}
      <div className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl flex items-center gap-2.5 text-xs text-slate-600">
        <Building2 size={15} className="text-teal-700 shrink-0" />
        <span>
          Operational Scope:{' '}
          <strong className="text-slate-900">
            {activeBranch.name} ({activeBranch.code})
          </strong>{' '}
          — full clinical, diagnostic, inpatient, and revenue control for this campus.
        </span>
      </div>

      {error && <DashboardErrorState message={error} onRetry={fetchDashboardData} />}

      {alerts.length > 0 && (
        <div className="flex flex-col gap-2">
          {alerts.slice(0, 3).map((alert) => (
            <DashboardAlert
              key={alert.id}
              type={alert.severity === 'CRITICAL' ? 'danger' : 'warning'}
              title={alert.title}
              message={alert.message}
              actionText="Inspect Module"
              onAction={() => alert.actionRoute && navigate(alert.actionRoute)}
            />
          ))}
        </div>
      )}

      {/* 3-Domain Operational Bento Scorecards */}
      {loading && !overview ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-56 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Domain 1: Patient Registry & OPD Throughput */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Outpatient &amp; Registry Flow
                </span>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    {(overview?.patients?.totalRegistered ?? 0).toLocaleString()}
                  </span>
                  <span className="badge badge-primary tabular-nums">
                    +{overview?.patients?.newInPeriod || 0} {period}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Total registered patients</div>
              </div>
              <RingGauge percentage={completionPct} size={72} strokeWidth={7} color="#0F766E" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-200 tabular-nums">
              <button
                type="button"
                onClick={() => navigate('/appointments')}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-teal-700 text-left transition-colors"
              >
                <div className="text-[11px] font-semibold text-slate-500">Scheduled Visits</div>
                <div className="text-lg font-extrabold text-slate-900">
                  {overview?.appointments?.total ?? 0}
                </div>
              </button>
              <button
                type="button"
                onClick={() => navigate('/consultations')}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-teal-700 text-left transition-colors"
              >
                <div className="text-[11px] font-semibold text-slate-500">Consultations Done</div>
                <div className="text-lg font-extrabold text-emerald-700">
                  {overview?.appointments?.consultationsCompleted ?? 0}
                </div>
              </button>
            </div>
          </div>

          {/* Domain 2: Inpatient Ward & Bed Capacity */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Inpatient Ward Capacity
                </span>
                <BedDouble size={16} className="text-teal-700" />
              </div>

              <div className="mt-2 flex items-baseline gap-2.5 tabular-nums">
                <span className="text-2xl font-extrabold text-slate-900">
                  {overview?.inpatient?.activeAdmissions ?? 0}
                </span>
                <span className="text-xs text-slate-500">active IPD admissions</span>
              </div>

              <div className="mt-4">
                <ProgressBar
                  value={occupancyPct}
                  max={100}
                  label="Bed Occupancy Rate"
                  sublabel={`${occupiedBeds} / ${totalBeds} beds (${occupancyPct}%)`}
                  color={occupancyPct > 85 ? '#DC2626' : '#0F766E'}
                  height={9}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-200 tabular-nums">
              <button
                type="button"
                onClick={() => navigate('/inpatient')}
                className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:border-emerald-600 text-left transition-colors"
              >
                <div className="text-[11px] font-semibold text-emerald-800">Available Beds</div>
                <div className="text-lg font-extrabold text-emerald-800">{availableBeds}</div>
              </button>
              <button
                type="button"
                onClick={() => navigate('/inpatient')}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-teal-700 text-left transition-colors"
              >
                <div className="text-[11px] font-semibold text-slate-500">Occupied Beds</div>
                <div className="text-lg font-extrabold text-slate-900">{occupiedBeds}</div>
              </button>
            </div>
          </div>

          {/* Domain 3: Finance, Pharmacy & Diagnostic Queues */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Revenue &amp; Ancillary Queues
                </span>
                <CreditCard size={16} className="text-sky-700" />
              </div>

              <div className="grid grid-cols-2 gap-3 mt-2.5 tabular-nums">
                <button
                  type="button"
                  onClick={() => navigate('/billing')}
                  className="text-left group"
                >
                  <div className="text-[11px] text-slate-500">Recognized Revenue</div>
                  <div className="text-xl font-extrabold text-slate-900 group-hover:text-teal-700">
                    ₹{(overview?.financial?.recognizedRevenue ?? 0).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold">
                    ₹{(overview?.financial?.cashCollections ?? 0).toLocaleString()} cash
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/billing')}
                  className="text-left group"
                >
                  <div className="text-[11px] text-slate-500">Accounts Receivable</div>
                  <div className="text-xl font-extrabold text-red-600">
                    ₹{(overview?.financial?.accountsReceivable ?? 0).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Unsettled folios</div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200 tabular-nums">
              <button
                type="button"
                onClick={() => navigate('/pharmacy')}
                className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-left hover:border-amber-500 transition-colors"
              >
                <div className="flex items-center gap-1 text-[10.5px] font-semibold text-amber-800">
                  <Boxes size={12} /> Stock
                </div>
                <div className="text-base font-extrabold text-amber-800 mt-0.5">
                  {overview?.pharmacy?.lowStockMedicines ?? 0}
                </div>
                <div className="text-[10px] text-amber-700">
                  {overview?.pharmacy?.nearExpiryBatches ?? 0} exp
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/laboratory')}
                className="p-2 rounded-lg bg-teal-50 border border-teal-200 text-left hover:border-teal-600 transition-colors"
              >
                <div className="flex items-center gap-1 text-[10.5px] font-semibold text-teal-800">
                  <Microscope size={12} /> Lab
                </div>
                <div className="text-base font-extrabold text-teal-800 mt-0.5">
                  {overview?.diagnostics?.pendingLabOrders ?? 0}
                </div>
                <div className="text-[10px] text-teal-700">pending</div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/radiology')}
                className="p-2 rounded-lg bg-sky-50 border border-sky-200 text-left hover:border-sky-600 transition-colors"
              >
                <div className="flex items-center gap-1 text-[10.5px] font-semibold text-sky-800">
                  <Radio size={12} /> RIS
                </div>
                <div className="text-base font-extrabold text-sky-800 mt-0.5">
                  {overview?.diagnostics?.pendingRadiologyStudies ?? 0}
                </div>
                <div className="text-[10px] text-sky-700">studies</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Branch Administrative Workflows */}
      <DashboardSection
        title="Branch Administrative Workflows"
        subtitle="Rapid navigation across clinical, workforce, ward, and facility configuration modules"
        icon={Settings}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <QuickActionRow
            icon={Users}
            label="Register Patient"
            description="Create & inspect patient MRN records"
            onClick={() => navigate('/patients')}
            tone="teal"
          />
          <QuickActionRow
            icon={Calendar}
            label="Book Appointment"
            description="Manage OPD slots & schedules"
            onClick={() => navigate('/appointments')}
            tone="info"
          />
          <QuickActionRow
            icon={Stethoscope}
            label="Consultant Roster"
            description="Assign doctors & clinical rooms"
            onClick={() => navigate('/doctors')}
            tone="success"
          />
          <QuickActionRow
            icon={UserCheck}
            label="Staff Directory"
            description="Employee profiles & access roles"
            onClick={() => navigate('/staff')}
            tone="warning"
          />
          <QuickActionRow
            icon={BedDouble}
            label="Ward & Bed Setup"
            description="Configure wards, beds & admissions"
            onClick={() => navigate('/inpatient')}
            tone="teal"
          />
          <QuickActionRow
            icon={Settings}
            label="Branch Settings"
            description="Facility policies & system defaults"
            onClick={() => navigate('/settings')}
            tone="slate"
          />
        </div>
      </DashboardSection>
    </div>
  );
};
