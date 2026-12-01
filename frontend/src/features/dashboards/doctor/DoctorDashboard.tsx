import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  Clock,
  CheckCircle2,
  Calendar,
  Pill,
  Microscope,
  Radio,
  BedDouble,
  AlertCircle,
  FileText,
  Activity,
  Search,
  Play,
  HeartPulse,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { RingGauge, QuickActionRow } from '../components/DashboardVisuals';
import type { Appointment } from '../../../types/appointment';

interface DoctorWorkloadMetrics {
  doctorId: string | null;
  message?: string;
  appointments: {
    total: number;
    completed: number;
    items: Appointment[];
  };
  consultations: {
    pendingDrafts: number;
    completed: number;
  };
}

export const DoctorDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [workload, setWorkload] = useState<DoctorWorkloadMetrics | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [queueFilter, setQueueFilter] = useState<'all' | 'waiting' | 'in_consultation' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [missingDoctorProfile, setMissingDoctorProfile] = useState<boolean>(false);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  // Use local clinic date instead of UTC to prevent midnight rollover mismatch
  const todayStr = useMemo(() => new Date().toLocaleDateString('en-CA'), []);

  const fetchDoctorData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const workloadRes = await fetch(`${apiBaseUrl}/api/v1/dashboard/doctor-workload?period=today`, {
        headers,
      }).then((r) => r.json());

      if (workloadRes.success && workloadRes.data) {
        if (!workloadRes.data.doctorId) {
          setMissingDoctorProfile(true);
          setWorkload(null);
          setAppointments([]);
        } else {
          setMissingDoctorProfile(false);
          setWorkload(workloadRes.data);

          const aptsUrl = new URL(`${apiBaseUrl}/api/v1/appointments`);
          aptsUrl.searchParams.set('doctor', String(workloadRes.data.doctorId));
          aptsUrl.searchParams.set('date', todayStr);
          aptsUrl.searchParams.set('limit', '50');

          const aptsRes = await fetch(aptsUrl.toString(), { headers }).then((r) => r.json());
          if (aptsRes.success) {
            const list = Array.isArray(aptsRes.data)
              ? aptsRes.data
              : aptsRes.data?.items || aptsRes.data?.data || [];
            setAppointments(list);
          }
        }
      } else {
        setError(workloadRes.error?.message || workloadRes.message || 'Failed to load clinician workload.');
      }
    } catch {
      setError('Unable to reach clinical workbench services.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl, todayStr]);

  useEffect(() => {
    fetchDoctorData();
  }, [fetchDoctorData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchDoctorData();
  };

  const waitingCount = useMemo(
    () =>
      appointments.filter((a) => {
        const s = (a.status || '').toLowerCase();
        return s === 'arrived' || s === 'waiting';
      }).length,
    [appointments],
  );

  const inConsultationCount = useMemo(
    () =>
      appointments.filter((a) => {
        const s = (a.status || '').toLowerCase();
        return s === 'in consultation' || s === 'in_consultation' || s === 'consulting';
      }).length,
    [appointments],
  );

  const completedCount = useMemo(
    () =>
      appointments.filter((a) => {
        const s = (a.status || '').toLowerCase();
        return s === 'completed' || s === 'visited';
      }).length,
    [appointments],
  );

  // Next spotlight patient (prioritize in-consultation -> arrived/waiting -> next scheduled)
  const spotlightPatient = useMemo(() => {
    const active = appointments.find((a) => {
      const s = (a.status || '').toLowerCase();
      return s === 'in consultation' || s === 'in_consultation' || s === 'consulting';
    });
    if (active) return active;

    const arrived = appointments.find((a) => {
      const s = (a.status || '').toLowerCase();
      return s === 'arrived' || s === 'waiting';
    });
    if (arrived) return arrived;

    return appointments.find((a) => {
      const s = (a.status || '').toLowerCase();
      return s !== 'completed' && s !== 'visited' && s !== 'cancelled';
    }) || null;
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      const s = (apt.status || '').toLowerCase();
      if (queueFilter === 'waiting' && !(s === 'arrived' || s === 'waiting')) return false;
      if (
        queueFilter === 'in_consultation' &&
        !(s === 'in consultation' || s === 'in_consultation' || s === 'consulting')
      ) {
        return false;
      }
      if (queueFilter === 'completed' && !(s === 'completed' || s === 'visited')) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (apt.patient?.name || '').toLowerCase();
        const mrn = String(apt.patient?.patientId || apt.patientId || '').toLowerCase();
        const notes = (apt.remarks || '').toLowerCase();
        return name.includes(q) || mrn.includes(q) || notes.includes(q);
      }

      return true;
    });
  }, [appointments, queueFilter, searchQuery]);

  const totalVisits = appointments.length;
  const completionPct = totalVisits > 0 ? Math.round((completedCount / totalVisits) * 100) : 0;
  const pendingDrafts = workload?.consultations.pendingDrafts || 0;

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Clinician Session Header */}
      <DashboardHeader
        title="Clinical Workbench"
        subtitle="Active outpatient queue, patient vitals check, and SOAP documentation flow"
        userName={currentUser?.name}
        userRole="Consultant Clinician"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={Stethoscope}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <button
            type="button"
            onClick={() => navigate('/consultations')}
            className="btn btn-primary"
            style={{ fontSize: 13 }}
          >
            <FileText size={15} />
            <span>Open Consultation Desk</span>
          </button>
        }
      />

      {/* Compact Clinical Telemetry Ribbon */}
      {!missingDoctorProfile && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setQueueFilter('waiting')}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold hover:bg-teal-100/70 transition-colors"
            >
              <Clock size={14} className="text-teal-700" />
              <span>Waiting Room:</span>
              <strong className="tabular-nums text-sm">{waitingCount}</strong>
            </button>

            <button
              type="button"
              onClick={() => setQueueFilter('in_consultation')}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold hover:bg-sky-100/70 transition-colors"
            >
              <Activity size={14} className="text-sky-700" />
              <span>In Consult:</span>
              <strong className="tabular-nums text-sm">{inConsultationCount}</strong>
            </button>

            <button
              type="button"
              onClick={() => setQueueFilter('completed')}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/70 transition-colors"
            >
              <CheckCircle2 size={14} className="text-emerald-700" />
              <span>Completed:</span>
              <strong className="tabular-nums text-sm">{completedCount}</strong>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold border ${
                pendingDrafts > 0
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <FileText size={13} />
              <span>Pending SOAP Drafts:</span>
              <strong className="tabular-nums">{pendingDrafts}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Missing Doctor Profile Notice */}
      {missingDoctorProfile && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-3.5 text-amber-900">
          <AlertCircle size={22} className="text-amber-600 shrink-0" />
          <div>
            <strong className="text-sm block mb-0.5">Doctor Record Not Linked</strong>
            <span className="text-[13px] leading-relaxed">
              Your login account ({currentUser?.email}) does not currently have a linked practitioner profile in the doctor register.
              Please ask an administrator to assign your user account in the Medical Staff roster.
            </span>
          </div>
        </div>
      )}

      {error && <DashboardErrorState message={error} onRetry={fetchDoctorData} />}

      {/* Two-Pane Clinical Workbench */}
      {!missingDoctorProfile && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left 8 Cols: Active Consultation Queue */}
          <div className="xl:col-span-8">
            <DashboardSection
              title="Today's Outpatient Queue"
              subtitle="Click Start Consult to launch the patient clinical chart & SOAP note"
              icon={Calendar}
              badge={`${filteredAppointments.length} shown`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter patient or MRN..."
                      className="pl-7 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-700 w-44"
                    />
                  </div>
                  <div className="flex bg-slate-100 rounded-lg p-0.5">
                    {(
                      [
                        { id: 'all', label: `All (${totalVisits})` },
                        { id: 'waiting', label: `Waiting (${waitingCount})` },
                        { id: 'in_consultation', label: `Active (${inConsultationCount})` },
                        { id: 'completed', label: `Done (${completedCount})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setQueueFilter(tab.id)}
                        className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md transition-colors ${
                          queueFilter === tab.id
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
              noPadding
            >
              {loading ? (
                <div className="p-5 space-y-3">
                  {[1, 2, 3, 4].map((row) => (
                    <div key={row} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : filteredAppointments.length === 0 ? (
                <DashboardEmptyState
                  icon={Calendar}
                  title={queueFilter === 'all' ? 'No Appointments Scheduled' : `No Patients in "${queueFilter}" Status`}
                  description="No scheduled patients match this queue filter for today."
                  actionText="Refresh Schedule"
                  onAction={fetchDoctorData}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Slot</th>
                        <th>Patient & MRN</th>
                        <th>Reason / Chief Note</th>
                        <th>Triage Vitals</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAppointments.map((apt) => {
                        const s = (apt.status || 'scheduled').toLowerCase();
                        const isWaiting = s === 'arrived' || s === 'waiting';
                        const isInConsult = s === 'in consultation' || s === 'in_consultation' || s === 'consulting';
                        const isCompleted = s === 'completed' || s === 'visited';
                        const patientName = apt.patient?.name || `Patient #${apt.patientId}`;
                        const initial = patientName.charAt(0).toUpperCase();

                        return (
                          <tr
                            key={apt.id}
                            className={isInConsult ? 'selected' : ''}
                            style={{
                              borderLeft: isInConsult
                                ? '3px solid #0F766E'
                                : isWaiting
                                  ? '3px solid #15803D'
                                  : '3px solid transparent',
                            }}
                          >
                            <td>
                              <div className="font-bold text-teal-700 tabular-nums">
                                {apt.timeSlot || apt.sTime?.split(' ')[1] || '09:00'}
                              </div>
                              <div className="text-[11px] text-slate-400">{apt.date}</div>
                            </td>

                            <td>
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-teal-50 border border-teal-200 text-teal-700 font-bold text-xs flex items-center justify-center shrink-0">
                                  {initial}
                                </div>
                                <div>
                                  <div className="font-semibold text-slate-900">{patientName}</div>
                                  <div className="text-[11.5px] text-slate-500 tabular-nums">
                                    MRN #{apt.patient?.patientId || apt.patientId}
                                    {apt.patient?.phone ? ` • ${apt.patient.phone}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="max-w-[190px]">
                              <div className="truncate text-slate-600" title={apt.remarks || 'Outpatient consultation'}>
                                {apt.remarks || 'Outpatient consultation'}
                              </div>
                            </td>

                            <td>
                              {apt.bp || apt.pulse || apt.temperature ? (
                                <div className="flex flex-wrap gap-1 tabular-nums">
                                  {apt.bp && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                      BP {apt.bp}
                                    </span>
                                  )}
                                  {apt.pulse && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                      HR {apt.pulse}
                                    </span>
                                  )}
                                  {apt.temperature && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                      {apt.temperature}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">Pending vitals</span>
                              )}
                            </td>

                            <td>
                              <span
                                className={`badge ${
                                  isInConsult
                                    ? 'badge-info'
                                    : isWaiting
                                      ? 'badge-primary'
                                      : isCompleted
                                        ? 'badge-success'
                                        : 'badge-warning'
                                }`}
                              >
                                {apt.status || 'scheduled'}
                              </span>
                            </td>

                            <td style={{ textAlign: 'right' }}>
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => navigate('/consultations', { state: { appointment: apt } })}
                                >
                                  <Stethoscope size={13} />
                                  <span>{isCompleted ? 'Review' : 'Start Consult'}</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() =>
                                    navigate('/prescriptions', {
                                      state: { patientId: apt.patientId, doctorId: apt.doctorId },
                                    })
                                  }
                                  title="Issue Prescription"
                                >
                                  <Pill size={13} className="text-emerald-700" />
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
          </div>

          {/* Right 4 Cols: Next Patient Spotlight, Clinical Progress & Module Dock */}
          <div className="xl:col-span-4 flex flex-col gap-4">
            {/* Next Patient Focus Spotlight */}
            <div className="bg-white border border-slate-200 border-l-4 border-l-teal-700 rounded-xl p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  Next Patient Focus
                </span>
                {spotlightPatient && (
                  <span className="badge badge-primary tabular-nums">
                    {spotlightPatient.timeSlot || spotlightPatient.sTime?.split(' ')[1] || '09:00'}
                  </span>
                )}
              </div>

              {loading ? (
                <div className="h-24 rounded-lg bg-slate-100 animate-pulse" />
              ) : spotlightPatient ? (
                <div>
                  <div className="text-base font-bold text-slate-900">
                    {spotlightPatient.patient?.name || `Patient #${spotlightPatient.patientId}`}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    MRN #{spotlightPatient.patient?.patientId || spotlightPatient.patientId}
                    {spotlightPatient.patient?.phone ? ` • ${spotlightPatient.patient.phone}` : ''}
                  </div>

                  <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    <div className="font-semibold text-slate-500 text-[11px] uppercase mb-1">Chief Note</div>
                    {spotlightPatient.remarks || 'Scheduled outpatient evaluation'}
                  </div>

                  {(spotlightPatient.bp || spotlightPatient.pulse || spotlightPatient.temperature) && (
                    <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-700 tabular-nums">
                      <HeartPulse size={14} className="text-teal-700 shrink-0" />
                      <span>
                        {[
                          spotlightPatient.bp ? `BP ${spotlightPatient.bp}` : '',
                          spotlightPatient.pulse ? `HR ${spotlightPatient.pulse}` : '',
                          spotlightPatient.temperature || '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/consultations', { state: { appointment: spotlightPatient } })}
                      className="btn btn-primary flex-1"
                      style={{ fontSize: 13 }}
                    >
                      <Play size={14} />
                      <span>Launch Consult</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('/prescriptions', {
                          state: { patientId: spotlightPatient.patientId, doctorId: spotlightPatient.doctorId },
                        })
                      }
                      className="btn btn-secondary"
                      title="Issue Prescription"
                    >
                      <Pill size={15} className="text-emerald-700" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-4 text-xs text-slate-500">
                  All scheduled outpatient consultations for today are cleared.
                </div>
              )}
            </div>

            {/* Session Completion Gauge */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  OPD Session Completion
                </div>
                <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                  {completedCount} <span className="text-sm font-medium text-slate-500">/ {totalVisits} visits</span>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {pendingDrafts > 0
                    ? `${pendingDrafts} unsigned draft note(s) remaining`
                    : 'All clinical notes signed'}
                </div>
              </div>
              <RingGauge percentage={completionPct} size={76} strokeWidth={7} color="#0F766E" />
            </div>

            {/* Clinical Modules Quick Jump */}
            <DashboardSection
              title="Clinical Modules"
              subtitle="Direct jump to diagnostic & ward views"
              icon={Stethoscope}
            >
              <div className="flex flex-col gap-2">
                <QuickActionRow
                  icon={Stethoscope}
                  label="Consultation Archive"
                  description="Review past encounters & amendments"
                  onClick={() => navigate('/consultations')}
                  tone="teal"
                />
                <QuickActionRow
                  icon={Pill}
                  label="Prescription Records"
                  description="Manage & print patient Rx orders"
                  onClick={() => navigate('/prescriptions')}
                  tone="success"
                />
                <QuickActionRow
                  icon={Microscope}
                  label="Laboratory Results"
                  description="Inspect verified pathology findings"
                  onClick={() => navigate('/laboratory')}
                  tone="warning"
                />
                <QuickActionRow
                  icon={Radio}
                  label="Radiology & PACS"
                  description="View imaging studies & impressions"
                  onClick={() => navigate('/radiology')}
                  tone="info"
                />
                <QuickActionRow
                  icon={BedDouble}
                  label="Inpatient Ward Rounds"
                  description="Admitted patient progress & beds"
                  onClick={() => navigate('/inpatient')}
                  tone="slate"
                />
              </div>
            </DashboardSection>
          </div>
        </div>
      )}
    </div>
  );
};
