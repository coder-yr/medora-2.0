import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Radio,
  Clock,
  CheckCircle2,
  Play,
  FileText,
  Search,
  Layers,
  Info,
  ShieldCheck,
  Eye,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { QuickActionRow } from '../components/DashboardVisuals';
import type { RadiologyDashboardMetrics, RadiologyOrder } from '../../../types/radiology';

function matchesModality(rawModality: string, selected: string): boolean {
  if (selected === 'all') return true;
  const m = rawModality.toLowerCase().trim();
  if (selected === 'xray') return m === 'xray' || m === 'xr' || m === 'x-ray';
  if (selected === 'ultrasound') return m === 'ultrasound' || m === 'us' || m === 'usg';
  return m === selected;
}

export const RadiologistDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId, userPermissions, userRole } = useAuth();
  const navigate = useNavigate();

  const hasPermission = useCallback(
    (perm: string) => userRole === 'Super Admin' || userPermissions.includes(perm),
    [userRole, userPermissions],
  );

  const [metrics, setMetrics] = useState<RadiologyDashboardMetrics['metrics'] | null>(null);
  const [orders, setOrders] = useState<RadiologyOrder[]>([]);

  const [selectedModality, setSelectedModality] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'in_progress' | 'reporting' | 'completed'
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [actionInProgressId, setActionInProgressId] = useState<number | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'info' | 'danger'; message: string } | null>(
    null,
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchRadiologyData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [metricsRes, ordersRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/radiology/dashboard`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/radiology/orders?limit=50`, { headers }).then((r) => r.json()),
      ]);

      if (metricsRes.success && metricsRes.data) {
        setMetrics(metricsRes.data.metrics || metricsRes.data);
      }

      if (ordersRes.success) {
        const list = Array.isArray(ordersRes.data)
          ? ordersRes.data
          : ordersRes.data?.items || ordersRes.data?.data || [];
        setOrders(list);
      }
    } catch {
      setError('Unable to load Radiology Information System (RIS) services. Please verify network connectivity.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl]);

  useEffect(() => {
    fetchRadiologyData();
  }, [fetchRadiologyData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchRadiologyData();
  };

  const handleAdvanceStudy = async (orderId: number, nextAction: 'start' | 'complete' | 'verify') => {
    if (!token) return;
    setActionInProgressId(orderId);
    setActionFeedback(null);

    try {
      let endpoint = '';
      let payload = {};

      if (nextAction === 'start') {
        endpoint = `${apiBaseUrl}/api/v1/radiology/orders/${orderId}/start`;
        payload = { equipmentRoom: 'Imaging Suite 1' };
      } else if (nextAction === 'complete') {
        endpoint = `${apiBaseUrl}/api/v1/radiology/orders/${orderId}/complete`;
        payload = { notes: 'Scan acquired successfully.' };
      } else if (nextAction === 'verify') {
        endpoint = `${apiBaseUrl}/api/v1/radiology/orders/${orderId}/verify`;
        payload = { verifiedNotes: 'Findings and impression verified.' };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }).then((r) => r.json());

      if (res.success || res.status === 200 || res.id) {
        setActionFeedback({
          type: 'info',
          message: `Order #${orderId} successfully advanced (${nextAction}).`,
        });
        fetchRadiologyData();
      } else {
        setActionFeedback({
          type: 'danger',
          message: res.error?.message || `Failed to perform ${nextAction} on Order #${orderId}.`,
        });
      }
    } catch {
      setActionFeedback({
        type: 'danger',
        message: `Network error while executing action for Order #${orderId}.`,
      });
    } finally {
      setActionInProgressId(null);
    }
  };

  const modalityCounts = useMemo(() => {
    const count = (key: string) =>
      orders.filter((o) => matchesModality(o.modality || o.radiologyExam?.modality || '', key)).length;
    return {
      all: orders.length,
      xray: count('xray'),
      ct: count('ct'),
      mri: count('mri'),
      ultrasound: count('ultrasound'),
      mammography: count('mammography'),
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const status = (order.status || '').toLowerCase();
      const modality = order.modality || order.radiologyExam?.modality || '';

      if (!matchesModality(modality, selectedModality)) return false;

      if (statusFilter === 'pending' && !['ordered', 'scheduled'].includes(status)) return false;
      if (statusFilter === 'in_progress' && !['arrived', 'in_progress'].includes(status)) return false;
      if (statusFilter === 'reporting' && !['done', 'report_pending', 'reported'].includes(status)) {
        return false;
      }
      if (statusFilter === 'completed' && !['reported', 'verified', 'completed'].includes(status)) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const pName = (order.patient?.name || '').toLowerCase();
        const pMrn = String(order.patient?.patientId || order.patientId || '').toLowerCase();
        const orderNum = String(order.orderNumber || order.id || '').toLowerCase();
        const exam = (order.examName || order.radiologyExam?.name || '').toLowerCase();
        const doctor = (order.doctor?.name || '').toLowerCase();
        return (
          pName.includes(q) ||
          pMrn.includes(q) ||
          orderNum.includes(q) ||
          exam.includes(q) ||
          doctor.includes(q)
        );
      }

      return true;
    });
  }, [orders, selectedModality, statusFilter, searchQuery]);

  const modalities = [
    { id: 'all', code: 'ALL', label: 'All Studies', count: modalityCounts.all },
    { id: 'xray', code: 'XR', label: 'X-Ray', count: modalityCounts.xray },
    { id: 'ct', code: 'CT', label: 'CT Scan', count: modalityCounts.ct },
    { id: 'mri', code: 'MRI', label: 'MRI', count: modalityCounts.mri },
    { id: 'ultrasound', code: 'US', label: 'Ultrasound', count: modalityCounts.ultrasound },
    { id: 'mammography', code: 'MG', label: 'Mammography', count: modalityCounts.mammography },
  ];

  const pipelineSteps = [
    {
      id: 'pending' as const,
      label: 'Scheduled / Ordered',
      value: metrics?.pendingOrders ?? 0,
      sub: `${metrics?.scheduledToday ?? 0} today`,
      icon: Clock,
      tone: 'text-amber-700',
    },
    {
      id: 'in_progress' as const,
      label: 'Suite Acquisition',
      value: (metrics?.inProgress ?? 0) + (metrics?.awaitingExamination ?? 0),
      sub: 'In exam room',
      icon: Play,
      tone: 'text-teal-700',
    },
    {
      id: 'reporting' as const,
      label: 'Interpretation & Verify',
      value: (metrics?.reportsPending ?? 0) + (metrics?.awaitingVerification ?? 0),
      sub: `${metrics?.awaitingVerification ?? 0} awaiting QA`,
      icon: FileText,
      tone: 'text-sky-700',
    },
    {
      id: 'completed' as const,
      label: 'Finalized Studies',
      value: metrics?.completedReports ?? 0,
      sub: 'Verified today',
      icon: CheckCircle2,
      tone: 'text-emerald-700',
    },
  ];

  return (
    <div className="flex flex-col gap-5 pb-10">
      <DashboardHeader
        title="Radiology & PACS Reading Console"
        subtitle="Multi-modality study tracking, acquisition suite workflow, and structured reporting"
        userName={currentUser?.name}
        userRole="Radiologist"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={Radio}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <button
            type="button"
            onClick={() => navigate('/radiology')}
            className="btn btn-primary"
            style={{ fontSize: 13 }}
          >
            <Radio size={15} />
            <span>Open RIS Workspace</span>
          </button>
        }
      />

      {/* Modality Selector Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {modalities.map((m) => {
          const isSelected = selectedModality === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedModality(m.id)}
              className={`rounded-xl border px-3.5 py-3 text-left transition-colors ${
                isSelected
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-900 hover:border-teal-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[10.5px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                    isSelected
                      ? 'bg-teal-600 text-white'
                      : 'bg-teal-50 text-teal-700 border border-teal-200'
                  }`}
                >
                  {m.code}
                </span>
                <strong className="text-lg font-extrabold tabular-nums">
                  {loading ? '—' : m.count}
                </strong>
              </div>
              <div
                className={`text-xs font-semibold mt-1.5 truncate ${
                  isSelected ? 'text-slate-200' : 'text-slate-600'
                }`}
              >
                {m.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Reading Pipeline Bar + PACS Info Chip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {pipelineSteps.map((step) => {
            const StepIcon = step.icon;
            const active = statusFilter === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setStatusFilter(active ? 'all' : step.id)}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'bg-teal-50 border-teal-700'
                    : 'bg-white border-slate-200 hover:border-teal-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>{step.label}</span>
                  <StepIcon size={15} className={step.tone} />
                </div>
                <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                  {loading ? '—' : step.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{step.sub}</div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-3 bg-sky-50 border border-sky-200 rounded-xl p-3.5 flex items-start gap-2.5">
          <Info size={16} className="text-sky-700 shrink-0 mt-0.5" />
          <div className="text-[11.5px] text-sky-900 leading-relaxed">
            <strong className="block text-sky-950">PACS-Ready RIS Active</strong>
            Live modality routing, scan state transitions, and verified report logs active; external DICOM Web bridge optional.
          </div>
        </div>
      </div>

      {actionFeedback && (
        <DashboardAlert
          type={actionFeedback.type}
          title={actionFeedback.type === 'info' ? 'Study Stage Updated' : 'Operation Notice'}
          message={actionFeedback.message}
          onDismiss={() => setActionFeedback(null)}
        />
      )}

      {error && (
        <DashboardAlert
          type="danger"
          title="RIS Diagnostic Notice"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Main Modality Reading Worklist */}
      <DashboardSection
        title="Diagnostic Reading Worklist"
        subtitle="Filter studies by modality, suite progression, and priority"
        icon={Radio}
        badge={`${filteredOrders.length} exams`}
        noPadding
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 rounded-lg p-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'in_progress', label: 'Scanning' },
                  { id: 'reporting', label: 'Report / QA' },
                  { id: 'completed', label: 'Final' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search patient, study, doctor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-7 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-700 w-52"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((r) => (
              <div key={r} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <DashboardEmptyState
            title="No imaging orders found"
            description={
              searchQuery
                ? `No orders match "${searchQuery}".`
                : 'No diagnostic imaging studies match the current modality and stage filters.'
            }
            icon={Radio}
            actionText="Open RIS Order Entry"
            onAction={() => navigate('/radiology')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Study # / Date</th>
                  <th>Patient</th>
                  <th>Modality & Exam</th>
                  <th>Referrer</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Workflow</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((ord) => {
                  const status = (ord.status || '').toLowerCase();
                  const modality = (ord.modality || ord.radiologyExam?.modality || 'XR').toUpperCase();
                  const isUrgent = ord.urgent || ord.urgency === 'urgent' || ord.urgency === 'stat';

                  return (
                    <tr
                      key={ord.id}
                      style={{
                        borderLeft:
                          ord.urgency === 'stat'
                            ? '3px solid #DC2626'
                            : isUrgent
                              ? '3px solid #D97706'
                              : '3px solid transparent',
                      }}
                    >
                      <td className="tabular-nums">
                        <div className="font-bold text-slate-900">
                          {ord.orderNumber || `RAD-${ord.id}`}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ord.orderDate ? new Date(ord.orderDate).toLocaleDateString() : 'N/A'}
                        </div>
                      </td>

                      <td>
                        <div className="font-semibold text-slate-900">
                          {ord.patient?.name || `Patient #${ord.patientId}`}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          MRN {ord.patient?.patientId || `PAT-${ord.patientId}`}
                          {ord.patient?.sex ? ` • ${ord.patient.sex}` : ''}
                        </div>
                      </td>

                      <td>
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-extrabold uppercase">
                            {modality}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {ord.examName || ord.radiologyExam?.name || 'General Radiograph'}
                          </span>
                        </div>
                        {ord.clinicalIndication && (
                          <div
                            className="text-[11px] text-slate-500 truncate max-w-[230px] mt-0.5"
                            title={ord.clinicalIndication}
                          >
                            Ind: {ord.clinicalIndication}
                          </div>
                        )}
                      </td>

                      <td>
                        <div className="font-medium text-slate-800">
                          {ord.doctor?.name || 'Attending Physician'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ord.doctor?.department || 'Clinical Medicine'}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`badge ${
                            ord.urgency === 'stat'
                              ? 'badge-danger'
                              : isUrgent
                                ? 'badge-warning'
                                : 'badge-neutral'
                          }`}
                        >
                          {ord.urgency || (ord.urgent ? 'URGENT' : 'ROUTINE')}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`badge ${
                            ['reported', 'completed', 'verified'].includes(status)
                              ? 'badge-success'
                              : ['in_progress', 'arrived'].includes(status)
                                ? 'badge-primary'
                                : status === 'done' || status === 'report_pending'
                                  ? 'badge-info'
                                  : 'badge-warning'
                          }`}
                        >
                          {status}
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div className="inline-flex gap-1.5 justify-end">
                          {status === 'ordered' || status === 'scheduled' ? (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStudy(ord.id, 'start')}
                              disabled={actionInProgressId === ord.id || !hasPermission('radiology_process')}
                              className="btn btn-primary btn-sm"
                            >
                              <Play size={11} />
                              <span>{actionInProgressId === ord.id ? 'Starting...' : 'Start Scan'}</span>
                            </button>
                          ) : status === 'arrived' || status === 'in_progress' ? (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStudy(ord.id, 'complete')}
                              disabled={actionInProgressId === ord.id || !hasPermission('radiology_process')}
                              className="btn btn-success btn-sm"
                            >
                              <CheckCircle2 size={11} />
                              <span>{actionInProgressId === ord.id ? 'Completing...' : 'Complete Scan'}</span>
                            </button>
                          ) : status === 'done' || status === 'report_pending' ? (
                            <button
                              type="button"
                              onClick={() => navigate('/radiology')}
                              className="btn btn-primary btn-sm"
                            >
                              <FileText size={11} />
                              <span>Enter Findings</span>
                            </button>
                          ) : status === 'reported' ? (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStudy(ord.id, 'verify')}
                              disabled={actionInProgressId === ord.id || !hasPermission('radiology_verify')}
                              className="btn btn-primary btn-sm"
                            >
                              <ShieldCheck size={11} />
                              <span>{actionInProgressId === ord.id ? 'Verifying...' : 'Verify'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate('/radiology')}
                              className="btn btn-secondary btn-sm"
                            >
                              <Eye size={11} />
                              <span>View</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </DashboardSection>

      {/* Bottom RIS Navigation Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <QuickActionRow
          icon={Radio}
          label="Imaging Orders & Scheduler"
          description="Schedule modality suites & create requisitions"
          onClick={() => navigate('/radiology')}
          tone="teal"
        />
        <QuickActionRow
          icon={Layers}
          label="Modality Exam Catalogue"
          description="Exam definitions, prep notes & pricing"
          onClick={() => navigate('/radiology')}
          tone="info"
        />
        <QuickActionRow
          icon={Stethoscope}
          label="Clinical Consultations"
          description="Cross-reference referring physician notes"
          onClick={() => navigate('/consultations')}
          tone="success"
        />
      </div>
    </div>
  );
};
