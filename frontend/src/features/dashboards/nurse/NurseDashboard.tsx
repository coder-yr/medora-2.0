import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BedDouble,
  CheckCircle2,
  Clock,
  Sparkles,
  HeartPulse,
  Search,
  Users,
  Building2,
  Pill,
  Microscope,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { SegmentedBar, QuickActionRow } from '../components/DashboardVisuals';
import type { InpatientDashboardMetrics, Admission, Bed } from '../../../types/inpatient';

export const NurseDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId, userPermissions, userRole } = useAuth();
  const navigate = useNavigate();

  const hasPermission = useCallback(
    (perm: string) => userRole === 'Super Admin' || userPermissions.includes(perm),
    [userRole, userPermissions],
  );

  const [metrics, setMetrics] = useState<InpatientDashboardMetrics | null>(null);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [cleaningBeds, setCleaningBeds] = useState<Bed[]>([]);

  const [statusFilter, setStatusFilter] = useState<'all' | 'admitted' | 'discharge_pending' | 'cleaning'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sanitizingBedId, setSanitizingBedId] = useState<string | number | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchNurseData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [metricsRes, admissionsRes, bedsRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/inpatient/dashboard`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/inpatient/admissions?limit=50`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/inpatient/beds?status=CLEANING`, { headers }).then((r) => r.json()),
      ]);

      if (metricsRes.success && metricsRes.data) {
        setMetrics(metricsRes.data);
      }

      if (admissionsRes.success) {
        const list = Array.isArray(admissionsRes.data)
          ? admissionsRes.data
          : admissionsRes.data?.items || admissionsRes.data?.data || [];
        setAdmissions(list);
      }

      if (bedsRes.success) {
        const bList = Array.isArray(bedsRes.data)
          ? bedsRes.data
          : bedsRes.data?.items || bedsRes.data?.data || [];
        setCleaningBeds(bList);
      }
    } catch {
      setError('Unable to load Inpatient Nursing & Bed Management services. Please check network connectivity.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl]);

  useEffect(() => {
    fetchNurseData();
  }, [fetchNurseData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchNurseData();
  };

  const handleMarkBedReady = async (bedId: string | number, bedNumber: string) => {
    if (!token) return;
    setSanitizingBedId(bedId);
    setActionSuccessMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/inpatient/beds/${bedId}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'AVAILABLE' }),
      }).then((r) => r.json());

      if (res.success || res.status === 200 || res.id) {
        setActionSuccessMessage(`Bed #${bedNumber} sanitized and marked AVAILABLE for admission.`);
        fetchNurseData();
      } else {
        setError(res.error?.message || `Failed to update status for Bed #${bedNumber}.`);
      }
    } catch {
      setError(`Network error while releasing Bed #${bedNumber}.`);
    } finally {
      setSanitizingBedId(null);
    }
  };

  const occupancyPct = useMemo(() => {
    if (!metrics) return 0;
    const val = Number(
      metrics.occupancyRate ??
        metrics.occupancyPercentage ??
        (metrics.totalBeds > 0 ? ((metrics.occupiedBeds || 0) / metrics.totalBeds) * 100 : 0),
    );
    return isNaN(val) ? 0 : Math.round(val * 10) / 10;
  }, [metrics]);

  const filteredAdmissions = useMemo(() => {
    return admissions.filter((adm) => {
      const status = (adm.status || '').toUpperCase();
      if (statusFilter === 'admitted' && !['ADMITTED', 'TRANSFERRED'].includes(status)) return false;
      if (statusFilter === 'discharge_pending' && status !== 'DISCHARGE_PENDING') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const pName = (adm.patient?.name || '').toLowerCase();
        const pMrn = String(adm.patient?.patientId || adm.patientId || '').toLowerCase();
        const admNum = String(adm.admissionNumber || adm.id || '').toLowerCase();
        const bedNum = String(adm.bed?.number || '').toLowerCase();
        const docName = (adm.attendingDoctor?.name || '').toLowerCase();
        const diag = (adm.diagnosis || '').toLowerCase();
        return (
          pName.includes(q) ||
          pMrn.includes(q) ||
          admNum.includes(q) ||
          bedNum.includes(q) ||
          docName.includes(q) ||
          diag.includes(q)
        );
      }

      return true;
    });
  }, [admissions, statusFilter, searchQuery]);

  const occupiedCount = metrics?.occupiedBeds ?? 0;
  const availableCount = metrics?.availableBeds ?? 0;
  const cleaningCount = metrics?.cleaningBeds ?? cleaningBeds.length;
  const activeAdmissionsCount = metrics?.activeAdmissionsCount ?? metrics?.activeAdmissions ?? admissions.length;
  const expectedDischargesCount =
    metrics?.expectedDischargesTodayCount ?? metrics?.expectedDischargesToday ?? 0;

  return (
    <div className="flex flex-col gap-5 pb-10">
      <DashboardHeader
        title="Ward Station & Bedside Care"
        subtitle="Real-time bed capacity telemetry, sanitization turnaround, and inpatient nursing worklist"
        userName={currentUser?.name}
        userRole="Nurse"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={BedDouble}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/inpatient')}
              className="btn btn-secondary"
              style={{ fontSize: 13 }}
            >
              <Building2 size={15} />
              <span>Inpatient Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="btn btn-primary"
              style={{ fontSize: 13 }}
            >
              <HeartPulse size={15} />
              <span>Vitals & Triage</span>
            </button>
          </div>
        }
      />

      {actionSuccessMessage && (
        <DashboardAlert
          type="info"
          title="Bed Sanitization Complete"
          message={actionSuccessMessage}
          onDismiss={() => setActionSuccessMessage(null)}
        />
      )}

      {error && (
        <DashboardAlert
          type="danger"
          title="Clinical Operations Notice"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Ward Capacity Hero Split: Left Segmented Bed Telemetry / Right 2x2 Action Tiles */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Ward Bed Utilization
              </span>
              <span className="badge badge-neutral tabular-nums">
                {metrics?.totalWards ?? 0} Wards
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 mt-2">
              <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
                {loading ? '—' : `${occupancyPct}%`}
              </span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {occupiedCount} occupied of {metrics?.totalBeds ?? 0} total beds
              </span>
            </div>
          </div>

          <div className="mt-5">
            <SegmentedBar
              height={12}
              segments={[
                { key: 'occ', label: 'Occupied', value: occupiedCount, color: '#0F766E' },
                { key: 'cln', label: 'Cleaning', value: cleaningCount, color: '#D97706' },
                { key: 'avl', label: 'Available', value: availableCount, color: '#15803D' },
              ]}
            />
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => navigate('/inpatient')}
            className="bg-white border border-slate-200 hover:border-teal-700 rounded-xl p-4 text-left transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Ready for Admission</span>
              <CheckCircle2 size={16} className="text-emerald-700" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {loading ? '—' : availableCount}
            </div>
            <div className="text-[11.5px] text-emerald-700 font-semibold mt-1">Allocate bed →</div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'cleaning' ? 'all' : 'cleaning')}
            className={`border rounded-xl p-4 text-left transition-colors ${
              statusFilter === 'cleaning'
                ? 'bg-amber-50 border-amber-500'
                : 'bg-white border-slate-200 hover:border-amber-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Sanitization / Cleaning</span>
              <Sparkles size={16} className="text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {loading ? '—' : cleaningCount}
            </div>
            <div className="text-[11.5px] text-amber-700 font-semibold mt-1">
              {cleaningBeds.length > 0 ? 'Nurse turnaround due' : 'All beds sanitized'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('admitted')}
            className={`border rounded-xl p-4 text-left transition-colors ${
              statusFilter === 'admitted'
                ? 'bg-teal-50 border-teal-700'
                : 'bg-white border-slate-200 hover:border-teal-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Admitted Inpatients</span>
              <Users size={16} className="text-teal-700" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {loading ? '—' : activeAdmissionsCount}
            </div>
            <div className="text-[11.5px] text-slate-500 mt-1">Active bedside roster</div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('discharge_pending')}
            className={`border rounded-xl p-4 text-left transition-colors ${
              statusFilter === 'discharge_pending'
                ? 'bg-sky-50 border-sky-700'
                : 'bg-white border-slate-200 hover:border-sky-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Expected Discharges</span>
              <Clock size={16} className="text-sky-700" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {loading ? '—' : expectedDischargesCount}
            </div>
            <div className="text-[11.5px] text-sky-700 font-semibold mt-1">Filter release list</div>
          </button>
        </div>
      </div>

      {/* Housekeeping / Bed Turnaround Queue */}
      {(cleaningBeds.length > 0 || statusFilter === 'cleaning') && (
        <DashboardSection
          title="Bed Turnaround & Sanitization Queue"
          subtitle="Release recently vacated beds after nursing inspection"
          icon={Sparkles}
          badge={`${cleaningBeds.length} pending`}
          action={
            <div className="flex items-center gap-2">
              {statusFilter === 'cleaning' && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="btn btn-secondary btn-sm"
                >
                  Show All Admissions
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/inpatient')}
                className="btn btn-secondary btn-sm"
              >
                View All Beds
              </button>
            </div>
          }
        >
          {cleaningBeds.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">
              No beds currently awaiting housekeeping turnaround.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {cleaningBeds.map((bed) => (
                <div
                  key={bed.id}
                  className="p-3.5 rounded-xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                      <BedDouble size={15} className="text-amber-600 shrink-0" />
                      <span>Bed #{bed.number}</span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Ward: <strong>{bed.category?.category || 'General Ward'}</strong>
                    </div>
                    {bed.description && (
                      <div className="text-[11px] text-amber-800 truncate mt-0.5">{bed.description}</div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleMarkBedReady(bed.id, bed.number)}
                    disabled={sanitizingBedId === bed.id || !hasPermission('inpatient_bed_manage')}
                    className="btn btn-success btn-sm shrink-0"
                    title={
                      !hasPermission('inpatient_bed_manage')
                        ? 'Requires Bed Manage permission'
                        : 'Release bed for admission'
                    }
                  >
                    <Sparkles size={13} />
                    <span>{sanitizingBedId === bed.id ? 'Updating...' : 'Mark Clean'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </DashboardSection>
      )}

      {/* Main Bedside Care Worklist */}
      <DashboardSection
        title="Inpatient Bedside Worklist"
        subtitle="Active admitted patients across nursing units"
        icon={BedDouble}
        badge={`${filteredAdmissions.length} admissions`}
        noPadding
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 rounded-lg p-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'admitted', label: 'Admitted' },
                  { id: 'discharge_pending', label: 'Discharge Pending' },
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
                placeholder="Search patient, bed, MRN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-7 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-700 w-48"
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
        ) : filteredAdmissions.length === 0 ? (
          <DashboardEmptyState
            title="No admitted patients found"
            description={
              searchQuery
                ? `No patient records match "${searchQuery}".`
                : 'There are currently no patients in this admission filter.'
            }
            icon={BedDouble}
            actionText="Open Inpatient Admission"
            onAction={() => navigate('/inpatient')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ward & Bed</th>
                  <th>Patient & MRN</th>
                  <th>Admission #</th>
                  <th>Attending Clinician</th>
                  <th>Diagnosis / Reason</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAdmissions.map((adm) => {
                  const status = (adm.status || '').toUpperCase();
                  const isPendingDischarge = status === 'DISCHARGE_PENDING';
                  const isAdmitted = status === 'ADMITTED' || status === 'TRANSFERRED';

                  return (
                    <tr key={adm.id} className={isPendingDischarge ? 'selected' : ''}>
                      <td>
                        <div className="flex items-center gap-1.5 font-bold text-teal-700">
                          <BedDouble size={14} />
                          <span>Bed #{adm.bed?.number || adm.bedId}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {adm.ward?.category || adm.ward?.name || 'General Ward'}
                        </div>
                      </td>

                      <td>
                        <div className="font-semibold text-slate-900">
                          {adm.patient?.name || `Patient #${adm.patientId}`}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          MRN {adm.patient?.patientId || `PAT-${adm.patientId}`}
                          {adm.patient?.sex ? ` • ${adm.patient.sex}` : ''}
                          {adm.patient?.age ? ` • ${adm.patient.age}y` : ''}
                        </div>
                      </td>

                      <td className="tabular-nums">
                        <div className="font-semibold text-slate-800">
                          {adm.admissionNumber || `ADM-${adm.id}`}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {adm.admissionDate ? new Date(adm.admissionDate).toLocaleDateString() : 'N/A'}
                        </div>
                      </td>

                      <td>
                        <div className="font-medium text-slate-800">
                          {adm.attendingDoctor?.name || 'Assigned Clinician'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {adm.attendingDoctor?.department || 'Medical Staff'}
                        </div>
                      </td>

                      <td className="max-w-[210px]">
                        <div
                          className="truncate text-slate-700 font-medium"
                          title={adm.diagnosis || adm.admissionReason || 'Clinical observation'}
                        >
                          {adm.diagnosis || adm.admissionReason || 'Clinical observation'}
                        </div>
                        {adm.admissionType && (
                          <span className="inline-block mt-0.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {adm.admissionType}
                          </span>
                        )}
                      </td>

                      <td>
                        <span
                          className={`badge ${
                            isPendingDischarge
                              ? 'badge-info'
                              : isAdmitted
                                ? 'badge-success'
                                : 'badge-neutral'
                          }`}
                        >
                          {isPendingDischarge && <Clock size={11} />}
                          {isAdmitted && <CheckCircle2 size={11} />}
                          <span>{status}</span>
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div className="inline-flex gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => navigate('/inpatient')}
                            className="btn btn-secondary btn-sm"
                          >
                            Care Details
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('/appointments')}
                            className="btn btn-primary btn-sm"
                          >
                            Vitals
                          </button>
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

      {/* Bottom Compact Nursing Shift Hubs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <QuickActionRow
          icon={BedDouble}
          label="Inpatient & Bed Allocation"
          description="Transfers, occupancy & discharge folios"
          onClick={() => navigate('/inpatient')}
          tone="teal"
        />
        <QuickActionRow
          icon={HeartPulse}
          label="Triage & Vital Signs"
          description="Temp, BP, SpO2 & intake vitals"
          onClick={() => navigate('/appointments')}
          tone="success"
        />
        <QuickActionRow
          icon={Pill}
          label="Medication Administration"
          description="Verify dispensed MAR schedules"
          onClick={() => navigate('/pharmacy')}
          tone="warning"
        />
        <QuickActionRow
          icon={Microscope}
          label="Lab Sample Collection"
          description="Phlebotomy & specimen dispatch"
          onClick={() => navigate('/laboratory')}
          tone="info"
        />
      </div>
    </div>
  );
};
