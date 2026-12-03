import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserPlus,
  Calendar,
  CreditCard,
  Search,
  Stethoscope,
  Clock,
  CheckCircle2,
  RefreshCw,
  MessageCircle,
  BellRing,
  IndianRupee,
  ArrowRight,
  Phone,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { QuickPatientModal } from '../../../components/QuickPatientModal';
import { formatClinicDate, getClinicTodayIso } from '../../../utils/clinic-date';
import type { Appointment } from '../../../types/appointment';
import type { Doctor } from '../../../types/doctor';
import type { Patient } from '../../../types/patient';

interface ClinicFollowUpRow {
  id: string;
  patientName?: string;
  patientPhone?: string;
  patient?: { name?: string; phone?: string };
  doctorName?: string;
  dueDate?: string;
  followUpDate?: string;
  status?: string;
  reason?: string;
  notes?: string;
}

interface ClinicInvoiceRow {
  id: string;
  invoiceNumber?: string | null;
  date: string;
  grossTotal: string | number;
  paid: string | number;
  balance: string | number;
  status: string;
  patient?: { id: string; name: string; phone?: string | null };
  doctor?: { id: string; name: string } | null;
  payments?: Array<{ amount: string | number; method?: string | null }>;
}

const normalizeWaPhone = (phone?: string | null): string | null => {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
};

export const ClinicTodayDashboard: React.FC = () => {
  const {
    token,
    apiBaseUrl,
    currentUser,
    activeBranchId,
    organization,
    userPermissions,
    hasModule,
  } = useAuth();
  const navigate = useNavigate();

  const todayIso = useMemo(() => getClinicTodayIso(), []);
  const perms = useMemo(
    () => new Set((userPermissions || []).map((p) => p.toLowerCase())),
    [userPermissions],
  );

  const canAddPatient = perms.has('patient_add') || perms.has('appointment_add');
  const canUpdateAppt = perms.has('appointment_update');
  const canConsult = perms.has('consultation_add') || perms.has('consultation_view');
  const canViewBilling = perms.has('invoice_view') && hasModule('billing');
  const canCollectPay = perms.has('payment_add') && hasModule('billing');
  const canViewFollowUps = perms.has('consultation_view') && hasModule('follow_ups');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [followUps, setFollowUps] = useState<ClinicFollowUpRow[]>([]);
  const [invoices, setInvoices] = useState<ClinicInvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Fast Patient / Mobile Lookup
  const [quickSearch, setQuickSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);

  // Quick Patient / Walk-In Modal
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickModalDefaultWalkIn, setQuickModalDefaultWalkIn] = useState(true);
  const [quickModalInitialSearch, setQuickModalInitialSearch] = useState('');

  // Inline 1-Tap Pay Drawer
  const [activePayInvoice, setActivePayInvoice] = useState<ClinicInvoiceRow | null>(null);
  const [upiRefInput, setUpiRefInput] = useState('');
  const [payingBusy, setPayingBusy] = useState(false);

  const loadTodayWorkspace = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const headers = { Authorization: `Bearer ${token}` };

    try {
      const apptUrl = new URL(`${apiBaseUrl}/api/v1/appointments`);
      apptUrl.searchParams.set('date', todayIso);
      apptUrl.searchParams.set('limit', '100');
      if (activeBranchId) apptUrl.searchParams.set('branchId', activeBranchId);

      const docUrl = new URL(`${apiBaseUrl}/api/v1/doctors`);
      docUrl.searchParams.set('limit', '100');

      const requests: Array<Promise<Response>> = [
        fetch(apptUrl.toString(), { headers }),
        fetch(docUrl.toString(), { headers }),
      ];

      if (canViewFollowUps) {
        const fuUrl = new URL(`${apiBaseUrl}/api/v1/follow-ups`);
        fuUrl.searchParams.set('limit', '20');
        requests.push(fetch(fuUrl.toString(), { headers }));
      }
      if (canViewBilling) {
        const invUrl = new URL(`${apiBaseUrl}/api/v1/invoices`);
        invUrl.searchParams.set('date', todayIso);
        invUrl.searchParams.set('limit', '50');
        if (activeBranchId) invUrl.searchParams.set('branchId', activeBranchId);
        requests.push(fetch(invUrl.toString(), { headers }));
      }

      const responses = await Promise.all(requests);
      const jsons = await Promise.all(responses.map((r) => r.json().catch(() => ({}))));

      const apptData = jsons[0]?.data?.data || jsons[0]?.data?.items || jsons[0]?.data || [];
      setAppointments(Array.isArray(apptData) ? apptData : []);

      const docData = jsons[1]?.data?.data || jsons[1]?.data?.items || jsons[1]?.data || [];
      setDoctors(Array.isArray(docData) ? docData : []);

      let idx = 2;
      if (canViewFollowUps) {
        const fuJson = jsons[idx++];
        const fuList = fuJson?.data?.items || fuJson?.data?.data || fuJson?.data || [];
        setFollowUps(Array.isArray(fuList) ? fuList : []);
      }
      if (canViewBilling) {
        const invJson = jsons[idx++];
        const invList = invJson?.data?.data || invJson?.data?.items || invJson?.data || [];
        setInvoices(Array.isArray(invList) ? invList : []);
      }
    } catch {
      setBanner({ type: 'error', text: 'Could not refresh today’s clinic schedule.' });
    } finally {
      setLoading(false);
    }
  }, [token, apiBaseUrl, todayIso, activeBranchId, canViewFollowUps, canViewBilling]);

  useEffect(() => {
    loadTodayWorkspace();
  }, [loadTodayWorkspace]);

  // Debounced Patient Lookup by Mobile / Name / MRN
  useEffect(() => {
    if (!token || quickSearch.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const url = new URL(`${apiBaseUrl}/api/v1/patients`);
        url.searchParams.set('q', quickSearch.trim());
        url.searchParams.set('limit', '8');
        if (activeBranchId) url.searchParams.set('branchId', activeBranchId);
        const res = await fetch(url.toString(), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        const rows = json?.data?.items || json?.data?.data || [];
        setSearchResults(Array.isArray(rows) ? rows : []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [quickSearch, token, apiBaseUrl, activeBranchId]);

  // Operational Queue Counters
  const stats = useMemo(() => {
    let waiting = 0;
    let scheduled = 0;
    let completed = 0;
    for (const a of appointments) {
      const st = (a.status || '').toLowerCase();
      if (['waiting', 'checked_in', 'called', 'in consultation', 'in_consultation', 'arrived'].includes(st)) {
        waiting++;
      } else if (st === 'scheduled' || st === 'confirmed' || st === 'pending confirmation') {
        scheduled++;
      } else if (st === 'completed' || st === 'visited' || st === 'treated') {
        completed++;
      }
    }

    let collectedToday = 0;
    let cashToday = 0;
    let upiToday = 0;
    let unpaidCount = 0;
    for (const inv of invoices) {
      collectedToday += Number(inv.paid || 0);
      if (Number(inv.balance || 0) > 0 && inv.status !== 'CANCELLED') {
        unpaidCount++;
      }
      for (const p of inv.payments || []) {
        const m = (p.method || 'Cash').toLowerCase();
        const amt = Number(p.amount || 0);
        if (m.includes('upi')) upiToday += amt;
        else if (m === 'cash') cashToday += amt;
      }
    }

    return { waiting, scheduled, completed, collectedToday, cashToday, upiToday, unpaidCount };
  }, [appointments, invoices]);

  const dueFollowUpsToday = useMemo(() => {
    return followUps
      .filter((f) => {
        const st = (f.status || '').toUpperCase();
        if (st === 'COMPLETED' || st === 'CANCELLED') return false;
        const d = (f.dueDate || f.followUpDate || '').slice(0, 10);
        return !d || d <= todayIso;
      })
      .slice(0, 6);
  }, [followUps, todayIso]);

  const unpaidInvoices = useMemo(() => {
    return invoices
      .filter((inv) => Number(inv.balance || 0) > 0 && inv.status !== 'CANCELLED')
      .slice(0, 6);
  }, [invoices]);

  const handleCheckIn = async (aptId: string) => {
    setActionBusyId(aptId);
    setBanner(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/appointments/${aptId}/check-in`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBanner({ type: 'success', text: 'Patient checked into today’s queue.' });
        loadTodayWorkspace();
      } else {
        setBanner({ type: 'error', text: json.error?.message || json.message || 'Check-in failed.' });
      }
    } catch {
      setBanner({ type: 'error', text: 'Network error during check-in.' });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleOpenConsult = async (apt: Appointment) => {
    const st = (apt.status || '').toLowerCase();
    if (canUpdateAppt && st !== 'completed' && st !== 'visited') {
      try {
        await fetch(`${apiBaseUrl}/api/v1/appointments/${apt.id}/start-consultation`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Proceed cleanly to consultation workspace even if status transition already ran
      }
    }
    navigate('/consultations', { state: { appointment: apt } });
  };

  const handleOneTapPay = async (inv: ClinicInvoiceRow, method: 'Cash' | 'UPI' | 'Card') => {
    const due = Number(inv.balance || 0);
    if (due <= 0) return;
    setPayingBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/invoices/${inv.id}/pay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amount: due,
          method,
          reference: upiRefInput.trim() || undefined,
          upiReference: method === 'UPI' ? upiRefInput.trim() || undefined : undefined,
          date: todayIso,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBanner({
          type: 'success',
          text: `Collected ₹${due.toFixed(2)} (${method}) for ${inv.patient?.name || 'Patient'}.`,
        });
        setActivePayInvoice(null);
        setUpiRefInput('');
        loadTodayWorkspace();
      } else {
        setBanner({ type: 'error', text: json.error?.message || json.message || 'Payment failed.' });
      }
    } catch {
      setBanner({ type: 'error', text: 'Network error recording payment.' });
    } finally {
      setPayingBusy(false);
    }
  };

  const openQuickModal = (walkIn: boolean, initialQ = '') => {
    setQuickModalDefaultWalkIn(walkIn);
    setQuickModalInitialSearch(initialQ);
    setQuickModalOpen(true);
  };

  const statusPill = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'in consultation' || s === 'in_consultation' || s === 'called') {
      return { bg: '#CCFBF1', color: '#0F766E', label: 'In Consult' };
    }
    if (s === 'waiting' || s === 'checked_in' || s === 'arrived') {
      return { bg: '#FEF3C7', color: '#92400E', label: 'Waiting' };
    }
    if (s === 'completed' || s === 'visited' || s === 'treated') {
      return { bg: '#DCFCE7', color: '#15803D', label: 'Done' };
    }
    if (s === 'cancelled') {
      return { bg: '#FEE2E2', color: '#DC2626', label: 'Cancelled' };
    }
    return { bg: '#E0F2FE', color: '#0369A1', label: 'Scheduled' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header & Quick Actions */}
      <div
        className="card"
        style={{
          padding: '18px 20px',
          background: '#FFFFFF',
          borderRadius: 12,
          border: '1px solid #E2E8F0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#0F172A' }}>
              Today’s Clinic
            </h2>
            <span
              style={{
                background: '#F0FDFA',
                color: '#0F766E',
                border: '1px solid #99F6E4',
                fontSize: 11.5,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 6,
              }}
            >
              {formatClinicDate(todayIso)} • IST
            </span>
          </div>
          <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#475569' }}>
            {organization?.name || 'Medora Clinic'} • Welcome, {currentUser?.name || 'Doctor'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {canAddPatient && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openQuickModal(true, '')}
            >
              <UserPlus size={16} /> + Walk-In / Register
            </button>
          )}
          {hasModule('appointments') && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/appointments', { state: { initialAction: 'book' } })}
            >
              <Calendar size={16} /> Book Appointment
            </button>
          )}
          {canViewBilling && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/billing')}
            >
              <CreditCard size={16} /> Billing Desk
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadTodayWorkspace}
            title="Refresh today's queue"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {banner && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            background: banner.type === 'success' ? '#F0FDF4' : '#FEF2F2',
            border: `1px solid ${banner.type === 'success' ? '#BBF7D0' : '#FECACA'}`,
            color: banner.type === 'success' ? '#15803D' : '#DC2626',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {banner.text}
        </div>
      )}

      {/* Instant Patient Mobile / Name Search Bar */}
      <div
        className="card"
        style={{
          padding: 14,
          background: '#FFFFFF',
          borderRadius: 12,
          border: '1px solid #E2E8F0',
        }}
      >
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Quick patient lookup: enter mobile (+91 98204...), name, or MRN to check-in or view family members..."
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              style={{ paddingLeft: 36 }}
            />
            <Search size={16} style={{ position: 'absolute', left: 11, top: 12, color: '#64748B' }} />
          </div>
          {quickSearch.trim().length >= 2 && canAddPatient && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openQuickModal(true, quickSearch.trim())}
            >
              Check-In / Add "{quickSearch.trim().slice(0, 16)}"
            </button>
          )}
        </div>

        {(searching || searchResults.length > 0) && quickSearch.trim().length >= 2 && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {searching ? (
              <div style={{ fontSize: 12.5, color: '#475569' }}>Searching records...</div>
            ) : (
              searchResults.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    fontSize: 13,
                  }}
                >
                  <div>
                    <strong style={{ color: '#0F172A' }}>{p.name}</strong>{' '}
                    <span style={{ color: '#0F766E', fontWeight: 600 }}>#{p.patientId || p.id}</span>
                    <span style={{ color: '#475569', marginLeft: 8 }}>
                      {p.age ? `${p.age}y` : ''} {p.sex || ''} • {p.phone || 'No mobile'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => openQuickModal(true, p.phone || p.name)}
                    >
                      Walk-In
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => navigate('/appointments', { state: { patient: p } })}
                    >
                      Book
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 4-Card Operational Summary Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 14,
        }}
      >
        <div className="card" style={{ padding: 16, borderRadius: 12, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={14} style={{ color: '#D97706' }} /> WAITING IN QUEUE
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#0F172A', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
            {stats.waiting}
          </div>
          <div style={{ fontSize: 12, color: '#475569' }}>Checked-in / in consultation</div>
        </div>

        <div className="card" style={{ padding: 16, borderRadius: 12, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={14} style={{ color: '#0369A1' }} /> SCHEDULED REMAINING
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#0F172A', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
            {stats.scheduled}
          </div>
          <div style={{ fontSize: 12, color: '#475569' }}>Upcoming today</div>
        </div>

        <div className="card" style={{ padding: 16, borderRadius: 12, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={14} style={{ color: '#15803D' }} /> SEEN TODAY
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#0F172A', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
            {stats.completed}
          </div>
          <div style={{ fontSize: 12, color: '#475569' }}>Completed visits</div>
        </div>

        {canViewBilling ? (
          <div className="card" style={{ padding: 16, borderRadius: 12, border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}>
              <IndianRupee size={14} style={{ color: '#0F766E' }} /> COLLECTED TODAY
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#0F766E', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
              ₹{stats.collectedToday.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: 12, color: '#475569' }}>
              Cash ₹{stats.cashToday.toLocaleString('en-IN')} • UPI ₹{stats.upiToday.toLocaleString('en-IN')}
              {stats.unpaidCount > 0 ? ` • ${stats.unpaidCount} pending` : ''}
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: 16, borderRadius: 12, border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}>
              <BellRing size={14} style={{ color: '#0F766E' }} /> FOLLOW-UPS DUE
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#0F766E', marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
              {dueFollowUpsToday.length}
            </div>
            <div style={{ fontSize: 12, color: '#475569' }}>Patients due for review</div>
          </div>
        )}
      </div>

      {/* Main Split: Live OPD Queue + Follow-ups / Quick Fee */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' }}>
        {/* Left: Today's OPD Appointments & Queue */}
        <div className="card" style={{ padding: 18, borderRadius: 12, border: '1px solid #E2E8F0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0F172A' }}>
              Today’s OPD Queue & Appointments ({appointments.length})
            </h3>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={() => navigate('/appointments')}
            >
              Full Schedule <ArrowRight size={13} />
            </button>
          </div>

          {loading ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#475569', fontSize: 13 }}>
              Loading today’s appointments...
            </div>
          ) : appointments.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#475569', fontSize: 13 }}>
              No appointments or walk-ins yet for today. Click <strong>+ Walk-In / Register</strong> above to add the first patient.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #E2E8F0', color: '#475569', textAlign: 'left', fontSize: 11.5 }}>
                    <th style={{ padding: '8px 10px' }}>Token / Time</th>
                    <th style={{ padding: '8px 10px' }}>Patient</th>
                    <th style={{ padding: '8px 10px' }}>Doctor</th>
                    <th style={{ padding: '8px 10px' }}>Status</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Quick Action</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((apt) => {
                    const pill = statusPill(apt.status);
                    const sLower = (apt.status || '').toLowerCase();
                    const isScheduled = sLower === 'scheduled' || sLower === 'confirmed' || sLower === 'pending confirmation';
                    const isDone = sLower === 'completed' || sLower === 'visited' || sLower === 'cancelled';
                    const patientPhone = apt.patient?.phone;

                    return (
                      <tr key={apt.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '10px 10px', whiteSpace: 'nowrap' }}>
                          <div style={{ fontWeight: 700, color: '#0F172A' }}>
                            {apt.tokenNumber || (apt.tokenNo ? `#${apt.tokenNo}` : apt.timeSlot || 'OPD')}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#475569' }}>{apt.timeSlot || 'Walk-in'}</div>
                        </td>
                        <td style={{ padding: '10px 10px' }}>
                          <div style={{ fontWeight: 700, color: '#0F172A' }}>
                            {apt.patient?.name || `Patient #${apt.patientId}`}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}>
                            {patientPhone && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <Phone size={11} /> {patientPhone}
                              </span>
                            )}
                            {apt.remarks && <span>• {apt.remarks}</span>}
                          </div>
                        </td>
                        <td style={{ padding: '10px 10px', color: '#334155' }}>
                          {apt.doctor?.name || 'Doctor'}
                        </td>
                        <td style={{ padding: '10px 10px' }}>
                          <span
                            style={{
                              padding: '3px 9px',
                              borderRadius: 999,
                              fontSize: 11.5,
                              fontWeight: 700,
                              background: pill.bg,
                              color: pill.color,
                            }}
                          >
                            {pill.label}
                          </span>
                        </td>
                        <td style={{ padding: '10px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            {isScheduled && canUpdateAppt && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '4px 10px', fontSize: 12 }}
                                disabled={actionBusyId === apt.id}
                                onClick={() => handleCheckIn(apt.id)}
                              >
                                Check In
                              </button>
                            )}
                            {!isDone && canConsult && (
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '4px 10px', fontSize: 12 }}
                                onClick={() => handleOpenConsult(apt)}
                              >
                                <Stethoscope size={13} /> Consult
                              </button>
                            )}
                            {canViewBilling && apt.patientId && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '4px 10px', fontSize: 12 }}
                                onClick={() =>
                                  navigate('/billing', {
                                    state: { invoicePatientId: apt.patientId, invoiceDoctorId: apt.doctorId },
                                  })
                                }
                              >
                                Bill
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
        </div>

        {/* Right Column: Pending Bills (1-Tap) + Follow-Ups Due Today */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {canCollectPay && (
            <div className="card" style={{ padding: 16, borderRadius: 12, border: '1px solid #E2E8F0' }}>
              <h3 style={{ margin: '0 0 10px 0', fontSize: 15, fontWeight: 700, color: '#0F172A' }}>
                Pending Collections Today ({unpaidInvoices.length})
              </h3>
              {unpaidInvoices.length === 0 ? (
                <div style={{ fontSize: 12.5, color: '#475569' }}>All today’s bills are settled.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {unpaidInvoices.map((inv) => {
                    const isExpanded = activePayInvoice?.id === inv.id;
                    return (
                      <div
                        key={inv.id}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13, color: '#0F172A' }}>
                              {inv.patient?.name || 'Patient'}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#475569' }}>
                              {inv.invoiceNumber || `INV #${inv.id}`} • Due ₹{Number(inv.balance).toFixed(2)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={() => setActivePayInvoice(isExpanded ? null : inv)}
                          >
                            {isExpanded ? 'Close' : 'Collect'}
                          </button>
                        </div>

                        {isExpanded && (
                          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="UPI Ref / UTR (optional)"
                              value={upiRefInput}
                              onChange={(e) => setUpiRefInput(e.target.value)}
                            />
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ flex: 1, fontSize: 12, padding: '6px 8px' }}
                                disabled={payingBusy}
                                onClick={() => handleOneTapPay(inv, 'Cash')}
                              >
                                Cash
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ flex: 1, fontSize: 12, padding: '6px 8px' }}
                                disabled={payingBusy}
                                onClick={() => handleOneTapPay(inv, 'UPI')}
                              >
                                UPI
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ flex: 1, fontSize: 12, padding: '6px 8px' }}
                                disabled={payingBusy}
                                onClick={() => handleOneTapPay(inv, 'Card')}
                              >
                                Card
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {canViewFollowUps && (
            <div className="card" style={{ padding: 16, borderRadius: 12, border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0F172A' }}>
                  Follow-ups Due ({dueFollowUpsToday.length})
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/follow-ups')}
                  style={{ background: 'none', border: 'none', color: '#0F766E', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  View all
                </button>
              </div>
              {dueFollowUpsToday.length === 0 ? (
                <div style={{ fontSize: 12.5, color: '#475569' }}>No overdue follow-ups today.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {dueFollowUpsToday.map((fu) => {
                    const pName = fu.patient?.name || fu.patientName || 'Patient';
                    const rawPhone = fu.patient?.phone || fu.patientPhone;
                    const waPhone = normalizeWaPhone(rawPhone);
                    const clinicName = organization?.name || 'our clinic';
                    const waMsg = encodeURIComponent(
                      `Namaste ${pName}, reminder from ${clinicName} for your follow-up consultation scheduled around ${fu.dueDate || fu.followUpDate || todayIso}. Please reply if you would like to confirm a slot.`,
                    );

                    return (
                      <div
                        key={fu.id}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#0F172A' }}>{pName}</div>
                          <div style={{ fontSize: 11.5, color: '#475569' }}>
                            Due: {(fu.dueDate || fu.followUpDate || todayIso).slice(0, 10)}
                            {fu.reason || fu.notes ? ` • ${(fu.reason || fu.notes || '').slice(0, 28)}` : ''}
                          </div>
                        </div>
                        {waPhone && (
                          <a
                            href={`https://wa.me/${waPhone}?text=${waMsg}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary"
                            style={{ padding: '4px 8px', fontSize: 11.5, color: '#15803D', textDecoration: 'none', flexShrink: 0 }}
                            title="Open WhatsApp reminder"
                          >
                            <MessageCircle size={13} /> WhatsApp
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Minimal-Field Quick Patient & Family Picker Modal */}
      <QuickPatientModal
        isOpen={quickModalOpen}
        onClose={() => setQuickModalOpen(false)}
        doctors={doctors}
        initialSearchQuery={quickModalInitialSearch}
        defaultAction={quickModalDefaultWalkIn ? 'walk_in' : 'register_only'}
        onCompleted={({ patient, appointment }) => {
          setQuickSearch('');
          setBanner({
            type: 'success',
            text: appointment
              ? `Walk-in token ${appointment.tokenNumber || ''} created for ${patient.name}.`
              : `Patient ${patient.name} registered successfully.`,
          });
          loadTodayWorkspace();
        }}
      />
    </div>
  );
};
