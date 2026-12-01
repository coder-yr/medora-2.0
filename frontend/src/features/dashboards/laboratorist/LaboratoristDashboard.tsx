import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Microscope,
  FlaskConical,
  TestTube2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  FileCheck,
  Search,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { QuickActionRow } from '../components/DashboardVisuals';
import type { LabDashboardMetrics, LabOrder, LabSample } from '../../../types/laboratory';

export const LaboratoristDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState<LabDashboardMetrics | null>(null);
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [samplesQueue, setSamplesQueue] = useState<LabSample[]>([]);

  const [stageFilter, setStageFilter] = useState<
    'all' | 'pending_collection' | 'processing' | 'verification' | 'completed'
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchLabData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [metricsRes, ordersRes, samplesRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/lab/dashboard`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/lab/orders?limit=50`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/lab/samples/queue`, { headers }).then((r) => r.json()),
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

      if (samplesRes.success) {
        const sList = Array.isArray(samplesRes.data)
          ? samplesRes.data
          : samplesRes.data?.items || samplesRes.data?.data || [];
        setSamplesQueue(sList);
      }
    } catch {
      setError('Unable to load Laboratory Information System services. Please check network connectivity.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl]);

  useEffect(() => {
    fetchLabData();
  }, [fetchLabData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchLabData();
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const status = (order.status || '').toUpperCase();
      if (
        stageFilter === 'pending_collection' &&
        !['REQUESTED', 'ORDERED', 'SAMPLE_PENDING'].includes(status)
      ) {
        return false;
      }
      if (
        stageFilter === 'processing' &&
        !['SAMPLE_COLLECTED', 'SAMPLE_RECEIVED', 'PROCESSING'].includes(status)
      ) {
        return false;
      }
      if (stageFilter === 'verification' && !['RESULT_ENTERED', 'PARTIAL'].includes(status)) {
        return false;
      }
      if (stageFilter === 'completed' && !['REPORTED', 'COMPLETED', 'VERIFIED'].includes(status)) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const pName = (order.patientName || order.patient?.name || '').toLowerCase();
        const pMrn = String(order.patient?.patientId || order.patientId || '').toLowerCase();
        const orderNum = String(order.orderNumber || order.id || '').toLowerCase();
        const category = (order.categoryName || order.category || '').toLowerCase();
        const docName = (order.doctorName || order.doctor?.name || '').toLowerCase();
        return (
          pName.includes(q) ||
          pMrn.includes(q) ||
          orderNum.includes(q) ||
          category.includes(q) ||
          docName.includes(q)
        );
      }

      return true;
    });
  }, [orders, stageFilter, searchQuery]);

  const funnelStages = [
    {
      step: '01',
      id: 'pending_collection' as const,
      title: 'Phlebotomy & Collection',
      count: metrics?.pendingOrders ?? metrics?.sampleCollectionQueue ?? samplesQueue.length,
      sublabel: `${metrics?.sampleCollectionQueue ?? samplesQueue.length} in collection queue`,
      icon: TestTube2,
      accent: 'border-amber-500 text-amber-700',
      activeBg: 'bg-amber-50 border-amber-600',
    },
    {
      step: '02',
      id: 'processing' as const,
      title: 'Analyzer & Bench Processing',
      count: metrics?.processingQueue ?? 0,
      sublabel: 'Active bench assays',
      icon: FlaskConical,
      accent: 'border-sky-600 text-sky-700',
      activeBg: 'bg-sky-50 border-sky-700',
    },
    {
      step: '03',
      id: 'verification' as const,
      title: 'Pathologist Verification',
      count: metrics?.awaitingVerification ?? 0,
      sublabel: 'Results pending sign-off',
      icon: FileCheck,
      accent: 'border-teal-700 text-teal-700',
      activeBg: 'bg-teal-50 border-teal-700',
    },
    {
      step: '04',
      id: 'completed' as const,
      title: 'Validated Reports',
      count: metrics?.completedReports ?? 0,
      sublabel: 'Released to clinicians',
      icon: CheckCircle2,
      accent: 'border-emerald-700 text-emerald-700',
      activeBg: 'bg-emerald-50 border-emerald-700',
    },
  ];

  const totalPipelineVolume = Math.max(
    1,
    funnelStages.reduce((acc, s) => acc + (s.count || 0), 0),
  );

  return (
    <div className="flex flex-col gap-5 pb-8">
      <DashboardHeader
        title="Laboratory Bench & LIS Pipeline"
        subtitle="Track specimen lifecycle from barcode accessioning to analyzer processing and validation"
        userName={currentUser?.name || 'Laboratorist'}
        userRole="Laboratorist"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={Microscope}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <button
            type="button"
            onClick={() => navigate('/laboratory')}
            className="btn btn-primary"
            style={{ fontSize: 13 }}
          >
            <FlaskConical size={15} />
            <span>Open LIS Workspace</span>
          </button>
        }
      />

      {/* Rejected Specimen Exception Callout */}
      {metrics && metrics.rejectedSamples > 0 && (
        <DashboardAlert
          type="danger"
          title={`Specimen Rejection Alert: ${metrics.rejectedSamples} sample(s) rejected`}
          message="Hemolyzed, clotted, or insufficient volume requires immediate recollection."
          actionText="Inspect Sample Queue"
          onAction={() => navigate('/laboratory')}
        />
      )}

      {error && (
        <DashboardErrorState title="Laboratory Diagnostics Error" message={error} onRetry={fetchLabData} />
      )}

      {/* Interactive 4-Stage Laboratory Workflow Funnel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {funnelStages.map((stage) => {
          const StageIcon = stage.icon;
          const active = stageFilter === stage.id;
          const sharePct = Math.round(((stage.count || 0) / totalPipelineVolume) * 100);

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setStageFilter(active ? 'all' : stage.id)}
              className={`rounded-xl border border-t-4 p-4 text-left transition-colors ${active
                  ? stage.activeBg
                  : 'bg-white border-slate-200 hover:border-teal-700'
                } ${stage.accent.split(' ')[0]}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 tabular-nums">
                  Stage {stage.step}
                </span>
                <StageIcon size={16} className={stage.accent.split(' ')[1]} />
              </div>
              <div className="text-xs font-bold text-slate-800 mt-1">{stage.title}</div>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {loading ? '—' : stage.count}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {sharePct}% load
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1 truncate">{stage.sublabel}</div>
            </button>
          );
        })}
      </div>

      {/* Main Dual-Pane Bench: 8 Col LIS Queue / 4 Col Specimen Accessioning Dock */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8">
          <DashboardSection
            title="Clinical Laboratory Bench Queue"
            subtitle="Filter requisitions by stage, clinician, or STAT priority"
            icon={ClipboardList}
            badge={`${filteredOrders.length} orders`}
            noPadding
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Order #, patient, panel, doctor..."
                    className="pl-7 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-700 w-52"
                  />
                </div>
                <div className="flex bg-slate-100 rounded-lg p-0.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pending_collection', label: 'Collect' },
                      { id: 'processing', label: 'Process' },
                      { id: 'verification', label: 'Verify' },
                      { id: 'completed', label: 'Done' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStageFilter(tab.id)}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${stageFilter === tab.id
                          ? 'bg-white text-teal-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3, 4].map((r) => (
                  <div key={r} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <DashboardEmptyState
                title={`No orders in '${stageFilter.replace(/_/g, ' ')}' stage`}
                description="Laboratory orders placed by OPD doctors and IPD wards appear here."
                icon={CheckCircle2}
                actionText="Refresh Diagnostics"
                onAction={handleManualRefresh}
              />
            ) : (
              <div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Patient & MRN</th>
                        <th>Panel & Referrer</th>
                        <th>Priority</th>
                        <th>Stage Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.slice(0, 10).map((ord) => {
                        const priority = (ord.priority || 'ROUTINE').toUpperCase();
                        const status = (ord.status || 'ORDERED').toUpperCase();
                        const isStat = priority === 'STAT';
                        const isUrgent = priority === 'URGENT';
                        const isCompleted = ['REPORTED', 'COMPLETED', 'VERIFIED'].includes(status);
                        const isResultEntered = status === 'RESULT_ENTERED';

                        return (
                          <tr
                            key={ord.id}
                            style={{
                              borderLeft: isStat
                                ? '3px solid #DC2626'
                                : isUrgent
                                  ? '3px solid #D97706'
                                  : '3px solid transparent',
                            }}
                          >
                            <td className="font-bold text-teal-700 tabular-nums">
                              #{ord.orderNumber || ord.id}
                            </td>
                            <td>
                              <div className="font-semibold text-slate-900">
                                {ord.patientName || ord.patient?.name || 'Walk-in Patient'}
                              </div>
                              <div className="text-[11px] text-slate-500 tabular-nums">
                                MRN #{ord.patient?.patientId || ord.patientId}
                              </div>
                            </td>
                            <td>
                              <div className="font-semibold text-slate-900">
                                {ord.categoryName || ord.category || 'Diagnostic Panel'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Dr. {ord.doctorName || ord.doctor?.name || 'Attending Clinician'}
                              </div>
                            </td>
                            <td>
                              <span
                                className={`badge ${isStat ? 'badge-danger' : isUrgent ? 'badge-warning' : 'badge-neutral'
                                  }`}
                              >
                                {priority}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`badge ${isCompleted
                                    ? 'badge-success'
                                    : isResultEntered
                                      ? 'badge-warning'
                                      : 'badge-info'
                                  }`}
                              >
                                {status.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                onClick={() => navigate('/laboratory')}
                                className="btn btn-primary btn-sm"
                              >
                                <span>
                                  {isResultEntered ? 'Verify' : isCompleted ? 'View' : 'Process'}
                                </span>
                                <ArrowRight size={12} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredOrders.length > 10 && (
                  <div className="p-3 text-center border-t border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => navigate('/laboratory')}
                      className="btn btn-secondary btn-sm"
                    >
                      View all {filteredOrders.length} orders in LIS Workspace
                    </button>
                  </div>
                )}
              </div>
            )}
          </DashboardSection>
        </div>

        {/* Right 4 Cols: Specimen Accessioning Dock & Bench Launchers */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <DashboardSection
            title="Specimen Accessioning Dock"
            subtitle="Phlebotomy tube intake & exception summary"
            icon={TestTube2}
            badge={`${samplesQueue.length} tubes`}
            noPadding
          >
            {loading ? (
              <div className="p-4 space-y-2.5">
                {[1, 2, 3].map((r) => (
                  <div key={r} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : samplesQueue.length === 0 ? (
              <div className="p-6 text-center text-slate-500">
                <CheckCircle2 size={28} className="text-emerald-600 mx-auto mb-2" />
                <div className="font-semibold text-sm text-slate-800">No samples pending accessioning</div>
                <div className="text-xs mt-0.5">All collected specimen tubes have been routed.</div>
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-200">
                {samplesQueue.slice(0, 8).map((sample) => (
                  <div key={sample.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-[13px] text-teal-700 font-mono">
                        {sample.sampleNumber}
                      </div>
                      <div className="text-xs text-slate-800 mt-0.5">
                        {sample.sampleType} • Order #{sample.labId}
                      </div>
                      {sample.lab?.patientName && (
                        <div className="text-[11px] text-slate-500 truncate">
                          {sample.lab.patientName}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <span
                        className={`badge ${sample.status === 'COLLECTED' ? 'badge-info' : 'badge-warning'
                          }`}
                      >
                        {sample.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('/laboratory')}
                        className="btn btn-secondary btn-sm"
                      >
                        Receive
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 flex items-center gap-1.5">
                <AlertTriangle size={13} className="text-amber-600" />
                Rejected Specimens
              </span>
              <strong className="tabular-nums text-slate-900">
                {metrics?.rejectedSamples ?? 0}
              </strong>
            </div>
          </DashboardSection>

          <DashboardSection title="LIS Bench Shortcuts" icon={Microscope}>
            <div className="flex flex-col gap-2">
              <QuickActionRow
                icon={TestTube2}
                label="Sample Collection & Intake"
                description="Barcode accessioning & tube labels"
                onClick={() => navigate('/laboratory')}
                tone="teal"
              />
              <QuickActionRow
                icon={FlaskConical}
                label="Enter Parameter Results"
                description="Bench analyzer values & flags"
                onClick={() => navigate('/laboratory')}
                tone="info"
              />
              <QuickActionRow
                icon={FileCheck}
                label="Verify Pathology Reports"
                description="Authorize final diagnostic release"
                onClick={() => navigate('/laboratory')}
                tone="success"
              />
              <QuickActionRow
                icon={ClipboardList}
                label="Test Catalog & Reference Ranges"
                description="Panels, units & critical ranges"
                onClick={() => navigate('/laboratory')}
                tone="warning"
              />
            </div>
          </DashboardSection>
        </div>
      </div>
    </div>
  );
};
