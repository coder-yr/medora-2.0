import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  Plus,
  UserCheck,
  CreditCard,
  Stethoscope,
  Search,
  ChevronRight,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { QuickActionRow } from '../components/DashboardVisuals';
import type { Appointment, FreeSlot } from '../../../types/appointment';
import type { Doctor } from '../../../types/doctor';

export const ReceptionistDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [doctorSlots, setDoctorSlots] = useState<FreeSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);
  const [totalPatients, setTotalPatients] = useState<number>(0);

  const [queueFilter, setQueueFilter] = useState<'all' | 'expected' | 'waiting' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [checkInSuccess, setCheckInSuccess] = useState<string | null>(null);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const todayStr = useMemo(() => new Date().toLocaleDateString('en-CA'), []);

  // Fetch appointments, doctors, and total registered patient count
  const fetchReceptionData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const aptsUrl = new URL(`${apiBaseUrl}/api/v1/appointments`);
      aptsUrl.searchParams.set('date', todayStr);
      aptsUrl.searchParams.set('limit', '100');
      if (activeBranchId) aptsUrl.searchParams.set('branchId', activeBranchId);

      const docsUrl = new URL(`${apiBaseUrl}/api/v1/doctors`);
      docsUrl.searchParams.set('limit', '50');
      if (activeBranchId) docsUrl.searchParams.set('branchId', activeBranchId);

      const [aptsRes, docsRes, overviewRes] = await Promise.all([
        fetch(aptsUrl.toString(), { headers }).then((r) => r.json()),
        fetch(docsUrl.toString(), { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/dashboard/overview?period=today`, { headers })
          .then((r) => r.json())
          .catch(() => ({ success: false })),
      ]);

      if (aptsRes.success) {
        const list = Array.isArray(aptsRes.data)
          ? aptsRes.data
          : aptsRes.data?.items || aptsRes.data?.data || [];
        setAppointments(list);
      } else {
        setError(aptsRes.error?.message || aptsRes.message || 'Failed to load daily appointment schedule.');
      }

      if (docsRes.success) {
        const docList = Array.isArray(docsRes.data)
          ? docsRes.data
          : docsRes.data?.items || docsRes.data?.data || [];
        setDoctorsList(docList);
        setSelectedDoctorId((prev) => (prev || (docList.length > 0 ? String(docList[0].id) : '')));
      }

      if (overviewRes.success && overviewRes.data?.patients?.totalRegistered) {
        setTotalPatients(overviewRes.data.patients.totalRegistered);
      }
    } catch {
      setError('Unable to communicate with the front desk operations service.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl, todayStr, activeBranchId]);

  useEffect(() => {
    fetchReceptionData();
  }, [fetchReceptionData]);

  // Fetch free slots independently when selectedDoctorId changes
  useEffect(() => {
    if (!token || !selectedDoctorId) {
      setDoctorSlots([]);
      return;
    }

    const fetchSlots = async () => {
      setSlotsLoading(true);
      try {
        const url = new URL(`${apiBaseUrl}/api/v1/appointments/free-slots`);
        url.searchParams.set('doctor', selectedDoctorId);
        url.searchParams.set('date', todayStr);

        const res = await fetch(url.toString(), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.data)) {
          setDoctorSlots(data.data);
        } else {
          setDoctorSlots([]);
        }
      } catch {
        setDoctorSlots([]);
      } finally {
        setSlotsLoading(false);
      }
    };

    fetchSlots();
  }, [token, apiBaseUrl, selectedDoctorId, todayStr]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchReceptionData();
  };

  // Non-blocking Instant Check-In
  const handleCheckInPatient = async (appointmentId: string, patientName: string) => {
    setCheckInError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/appointments/${appointmentId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'arrived' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCheckInSuccess(`Patient ${patientName} checked in to waiting room.`);
        setTimeout(() => setCheckInSuccess(null), 4500);
        setAppointments((prev) =>
          prev.map((a) => (a.id === appointmentId ? { ...a, status: 'arrived' } : a)),
        );
      } else {
        setCheckInError(data.error?.message || 'Failed to update check-in status.');
      }
    } catch {
      setCheckInError('Network error updating check-in status.');
    }
  };

  const expectedCount = useMemo(
    () => appointments.filter((a) => (a.status || '').toLowerCase() === 'scheduled').length,
    [appointments],
  );
  const waitingCount = useMemo(
    () =>
      appointments.filter((a) => {
        const s = (a.status || '').toLowerCase();
        return s === 'arrived' || s === 'waiting';
      }).length,
    [appointments],
  );
  const inConsultCount = useMemo(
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

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      const s = (apt.status || 'scheduled').toLowerCase();
      if (queueFilter === 'expected' && s !== 'scheduled') return false;
      if (queueFilter === 'waiting' && !(s === 'arrived' || s === 'waiting')) return false;
      if (queueFilter === 'completed' && !(s === 'completed' || s === 'visited')) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const pName = (apt.patient?.name || '').toLowerCase();
        const mrn = String(apt.patient?.patientId || apt.patientId || '').toLowerCase();
        const phone = (apt.patient?.phone || '').toLowerCase();
        const docName = (apt.doctor?.name || '').toLowerCase();
        return pName.includes(q) || mrn.includes(q) || phone.includes(q) || docName.includes(q);
      }

      return true;
    });
  }, [appointments, queueFilter, searchQuery]);

  const pipelineStages = [
    {
      id: 'all' as const,
      label: "Today's Total",
      count: appointments.length,
      note: 'Booked visits',
      icon: Calendar,
      tone: 'border-slate-200 bg-white text-slate-900',
      activeTone: 'border-teal-700 bg-teal-50/60',
    },
    {
      id: 'expected' as const,
      label: 'Expected Arrivals',
      count: expectedCount,
      note: 'Awaiting check-in',
      icon: Clock,
      tone: 'border-slate-200 bg-white text-amber-700',
      activeTone: 'border-amber-600 bg-amber-50/60',
    },
    {
      id: 'waiting' as const,
      label: 'Lobby / Waiting',
      count: waitingCount,
      note: `${inConsultCount} in consult`,
      icon: UserCheck,
      tone: 'border-slate-200 bg-white text-teal-700',
      activeTone: 'border-teal-700 bg-teal-50',
    },
    {
      id: 'completed' as const,
      label: 'Visits Concluded',
      count: completedCount,
      note: `${totalPatients.toLocaleString()} total in MRN`,
      icon: CheckCircle2,
      tone: 'border-slate-200 bg-white text-emerald-700',
      activeTone: 'border-emerald-700 bg-emerald-50/60',
    },
  ];

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Action-First Reception Header */}
      <DashboardHeader
        title="Front Desk Operations Console"
        subtitle="Patient arrival verification, walk-in registration, and real-time slot booking"
        userName={currentUser?.name}
        userRole="Front Desk Officer"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={Users}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/patients')}
              className="btn btn-secondary"
              style={{ fontSize: 13 }}
            >
              <UserPlus size={15} className="text-teal-700" />
              <span>Register Patient</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/appointments', { state: { initialAction: 'book' } })}
              className="btn btn-primary"
              style={{ fontSize: 13 }}
            >
              <Plus size={15} />
              <span>Book Appointment</span>
            </button>
          </div>
        }
      />

      {checkInSuccess && (
        <DashboardAlert
          type="success"
          title="Arrival Confirmed"
          message={checkInSuccess}
          onDismiss={() => setCheckInSuccess(null)}
        />
      )}

      {checkInError && (
        <DashboardAlert
          type="danger"
          title="Check-In Action Failed"
          message={checkInError}
          onDismiss={() => setCheckInError(null)}
        />
      )}

      {error && <DashboardErrorState message={error} onRetry={fetchReceptionData} />}

      {/* Interactive Outpatient Flow Pipeline Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {pipelineStages.map((stage, idx) => {
          const StageIcon = stage.icon;
          const isSelected = queueFilter === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setQueueFilter(stage.id)}
              className={`relative text-left rounded-xl border p-4 transition-colors ${
                isSelected ? stage.activeTone : stage.tone
              } hover:border-teal-700`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">{stage.label}</span>
                <StageIcon size={16} className="text-slate-500" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
                {loading && appointments.length === 0 ? '—' : stage.count}
              </div>
              <div className="text-[11.5px] text-slate-500 mt-1 flex items-center justify-between">
                <span>{stage.note}</span>
                {idx < pipelineStages.length - 1 && (
                  <ChevronRight size={14} className="hidden lg:inline text-slate-300" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split: 7 Col Arrival Check-In Desk / 5 Col Live Slot Picker */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Live Arrival & Check-In Table */}
        <div className="xl:col-span-7">
          <DashboardSection
            title="Live Arrival & Lobby Queue"
            subtitle="Verify patient arrival in one click to notify consultant room"
            icon={Clock}
            badge={`${filteredAppointments.length} visits`}
            action={
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patient, phone, doctor..."
                  className="pl-7 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-700 w-56"
                />
              </div>
            }
            noPadding
          >
            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : filteredAppointments.length === 0 ? (
              <DashboardEmptyState
                icon={Calendar}
                title="No Patient Arrivals Found"
                description="No patients match the selected stage or search filter for today."
                actionText="Book New Appointment"
                onAction={() => navigate('/appointments', { state: { initialAction: 'book' } })}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Patient</th>
                      <th>Consultant</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Desk Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAppointments.map((apt) => {
                      const s = (apt.status || 'scheduled').toLowerCase();
                      const isScheduled = s === 'scheduled';
                      const isWaiting = s === 'arrived' || s === 'waiting';
                      const isCompleted = s === 'completed' || s === 'visited';

                      return (
                        <tr key={apt.id}>
                          <td className="font-bold text-teal-700 tabular-nums whitespace-nowrap">
                            {apt.timeSlot || apt.sTime?.split(' ')[1] || '09:00'}
                          </td>
                          <td>
                            <div className="font-semibold text-slate-900">
                              {apt.patient?.name || `Patient #${apt.patientId}`}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              MRN #{apt.patient?.patientId || apt.patientId}
                              {apt.patient?.phone ? ` • ${apt.patient.phone}` : ''}
                            </div>
                          </td>
                          <td>
                            <div className="font-medium text-slate-800">
                              {apt.doctor?.name || `Doctor #${apt.doctorId}`}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {apt.doctor?.department || 'General Medicine'}
                            </div>
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                isWaiting
                                  ? 'badge-primary'
                                  : isCompleted
                                    ? 'badge-success'
                                    : isScheduled
                                      ? 'badge-warning'
                                      : 'badge-neutral'
                              }`}
                            >
                              {apt.status || 'scheduled'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {isScheduled ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() =>
                                  handleCheckInPatient(apt.id, apt.patient?.name || 'Patient')
                                }
                              >
                                <UserCheck size={13} />
                                <span>Check In</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => navigate('/appointments')}
                              >
                                Details
                              </button>
                            )}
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

        {/* Right 5 Cols: Consultant Slot Lookup + Front Desk Quick Actions */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          <DashboardSection
            title="Live Slot Booking Matrix"
            subtitle={`Open consultation times for today (${todayStr})`}
            icon={Stethoscope}
          >
            <div className="mb-3.5">
              <label className="form-label" style={{ fontSize: 12 }}>
                Consultant Clinician
              </label>
              <select
                className="form-select"
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
              >
                {doctorsList.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.department ? d.department.replace(/_\d{10,}/g, '') : 'General'})
                  </option>
                ))}
              </select>
            </div>

            {slotsLoading ? (
              <div className="py-6 text-center text-xs text-slate-500">Querying available slots...</div>
            ) : doctorSlots.length === 0 ? (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                No free slots available for this consultant today.
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  <span>Tap a slot to pre-fill booking</span>
                  <span className="text-emerald-700 tabular-nums">{doctorSlots.length} open</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                  {doctorSlots.map((slot, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const doc = doctorsList.find((d) => String(d.id) === selectedDoctorId);
                        navigate('/appointments', {
                          state: {
                            doctor: doc,
                            initialAction: 'book',
                          },
                        });
                      }}
                      className="px-2 py-2 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-bold tabular-nums text-center transition-colors"
                      title={`Book appointment at ${slot.start}`}
                    >
                      {slot.start}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </DashboardSection>

          <DashboardSection
            title="Reception Counter Links"
            subtitle={`Registered Master Index: ${totalPatients.toLocaleString()} patients`}
            icon={Users}
          >
            <div className="flex flex-col gap-2">
              <QuickActionRow
                icon={Users}
                label="Search Patient Records"
                description="Master index lookup & demographics"
                onClick={() => navigate('/patients')}
                tone="teal"
              />
              <QuickActionRow
                icon={Calendar}
                label="Full Appointment Calendar"
                description="Reschedule & multi-day view"
                onClick={() => navigate('/appointments')}
                tone="info"
              />
              <QuickActionRow
                icon={CreditCard}
                label="Raise Patient Invoice"
                description="Generate OPD registration / consult bill"
                onClick={() => navigate('/billing')}
                tone="warning"
              />
              <QuickActionRow
                icon={Stethoscope}
                label="Consultant Roster"
                description="Check doctor schedules & rooms"
                onClick={() => navigate('/doctors')}
                tone="success"
              />
            </div>
          </DashboardSection>
        </div>
      </div>
    </div>
  );
};
