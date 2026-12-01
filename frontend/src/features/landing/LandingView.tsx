import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  ArrowRight,
  Users,
  Pill,
  Microscope,
  Radio,
  BedDouble,
  IndianRupee,
  Building2,
  ShieldCheck,
  Clock,
  CheckCircle2,
  FileText,
  Layers,
  Activity,
  Search,
  Sparkles,
  Play,
  Pause,
  ClipboardCheck,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDefaultRouteForRole } from '../../app/navigation-utils';

type PreviewRoleKey = 'doctor' | 'receptionist' | 'nurse' | 'pharmacist' | 'laboratorist' | 'cashier';

const PREVIEW_ORDER: PreviewRoleKey[] = [
  'doctor',
  'receptionist',
  'nurse',
  'pharmacist',
  'laboratorist',
  'cashier',
];

const ROLE_PREVIEWS: Record<
  PreviewRoleKey,
  {
    label: string;
    badge: string;
    title: string;
    subtitle: string;
    highlightLabel: string;
    highlightValue: string;
    metricLabel: string;
    metricPct: number;
    rows: Array<{ col1: string; col2: string; status: string; tone: 'teal' | 'amber' | 'green' | 'sky' }>;
  }
> = {
  doctor: {
    label: 'Doctor',
    badge: 'Consultant Clinician',
    title: 'Clinical Workbench & SOAP Station',
    subtitle: 'Waiting queue, vitals alerts, next-patient spotlight, and consultation launch',
    highlightLabel: 'Next Patient Focus',
    highlightValue: 'OPD-1042 · Vitals Ready',
    metricLabel: 'OPD Session Completion',
    metricPct: 78,
    rows: [
      { col1: 'OPD-1042 · Hypertension Follow-Up', col2: 'BP 128/82 · HR 74 bpm', status: 'In Consult', tone: 'sky' },
      { col1: 'OPD-1043 · Acute Febrile Screening', col2: 'Temp 100.4°F · Waiting', status: 'Launch', tone: 'teal' },
      { col1: 'OPD-1044 · Routine Metabolic Review', col2: 'SOAP Signed & Archived', status: 'Completed', tone: 'green' },
    ],
  },
  receptionist: {
    label: 'Reception',
    badge: 'Front Desk Officer',
    title: 'Arrival Check-In & Live Slot Matrix',
    subtitle: 'Connected arrival pipeline paired with instant consultant slot booking',
    highlightLabel: 'Lobby Pipeline',
    highlightValue: 'Expected -> Lobby -> Consult',
    metricLabel: 'Morning Slot Utilization',
    metricPct: 84,
    rows: [
      { col1: '09:45 AM · Walk-In General Medicine', col2: 'Pending Desk Arrival', status: 'Check In', tone: 'amber' },
      { col1: '10:00 AM · Cardiology Review Slot', col2: 'Lobby Arrived · Doctor Notified', status: 'Waiting', tone: 'teal' },
      { col1: '10:15 AM · Pediatrics Immunization', col2: 'Outpatient Visit Closed', status: 'Visited', tone: 'green' },
    ],
  },
  nurse: {
    label: 'Nursing',
    badge: 'Ward Station',
    title: 'Ward Bed Telemetry & Turnaround Board',
    subtitle: 'Live occupied/cleaning/available bed mix and bedside care worklist',
    highlightLabel: 'Ward Occupancy',
    highlightValue: 'Occupied · Cleaning · Open',
    metricLabel: 'Active Bed Allocation',
    metricPct: 72,
    rows: [
      { col1: 'Bed #ICU-04 · Post-Op Observation', col2: 'Vitals Due · Ward 2', status: 'Admitted', tone: 'teal' },
      { col1: 'Bed #GEN-12 · Housekeeping Turnaround', col2: 'Vacated · Nurse Inspection', status: 'Mark Clean', tone: 'amber' },
      { col1: 'Bed #MED-08 · Discharge Scheduled', col2: 'Release Summary Ready', status: 'Discharge', tone: 'sky' },
    ],
  },
  pharmacist: {
    label: 'Pharmacy',
    badge: 'Dispensary FEFO',
    title: 'E-Rx Fulfilment & 30-Day Expiry Radar',
    subtitle: 'First-expiry-first-out batch selection, low stock monitor, and GRN intake',
    highlightLabel: 'FEFO Batch Guard',
    highlightValue: 'Quarantine & Expiry Alerts',
    metricLabel: 'Daily Rx Clearance',
    metricPct: 88,
    rows: [
      { col1: 'Rx #4821 · 4 Prescribed Formulations', col2: 'Batch B24-09 Selected', status: 'Dispense', tone: 'teal' },
      { col1: 'SKU Alert · Amoxicillin 500mg Caps', col2: '8 strips under threshold', status: 'Low Stock', tone: 'amber' },
      { col1: 'Rx #4819 · Inpatient Ward Order', col2: 'Settled & Logged', status: 'Dispensed', tone: 'green' },
    ],
  },
  laboratorist: {
    label: 'Lab (LIS)',
    badge: 'Diagnostic Bench',
    title: '4-Stage Specimen Funnel & Accession Dock',
    subtitle: 'Barcode sample accessioning, STAT assay routing, and pathologist sign-off',
    highlightLabel: 'Specimen Pipeline',
    highlightValue: 'Collect -> Bench -> Verify',
    metricLabel: 'TAT Verification SLA',
    metricPct: 91,
    rows: [
      { col1: 'LAB-908 · Complete Blood Count (STAT)', col2: 'EDTA Tube Accessioned', status: 'Processing', tone: 'sky' },
      { col1: 'LAB-909 · Lipid Profile Panel', col2: 'Parameters Recorded', status: 'Verify', tone: 'amber' },
      { col1: 'LAB-904 · HbA1c Glycated Assay', col2: 'Pathologist Released', status: 'Reported', tone: 'green' },
    ],
  },
  cashier: {
    label: 'Cashier POS',
    badge: 'POS Register',
    title: 'Cashier Shift Till & Folio Settlement',
    subtitle: 'Declared opening float, split cash/UPI/card receipts, and shift audit close',
    highlightLabel: 'Shift Till Balance',
    highlightValue: 'Float + Cash - Payouts',
    metricLabel: 'Counter Settlement Rate',
    metricPct: 94,
    rows: [
      { col1: 'INV-2204 · Outpatient Consult + Lab', col2: '₹1,450 Balance Due', status: 'Collect POS', tone: 'amber' },
      { col1: 'INV-2203 · Pharmacy Dispensary Folio', col2: 'UPI Reference Logged', status: 'Settled', tone: 'green' },
      { col1: 'Drawer #1 · Morning Cash Shift', col2: 'Audit Journal Balanced', status: 'Shift Open', tone: 'teal' },
    ],
  },
};

const CONNECTED_FLOW_STEPS = [
  {
    id: 'checkin',
    step: '01',
    title: 'Front Desk Check-In',
    role: 'Receptionist',
    icon: Users,
    summary: 'Patient arrives at desk, MRN is verified or created, and 1-click arrival marks them Waiting for their consultant.',
    emits: ['Updates Doctor Queue live', 'Captures Walk-in or Slot Booking'],
  },
  {
    id: 'consult',
    step: '02',
    title: 'Clinical Examination',
    role: 'Doctor & Nurse',
    icon: Stethoscope,
    summary: 'Clinician reviews triage vitals, records structured SOAP notes, and signs prescriptions or diagnostic requisitions.',
    emits: ['Queues Rx to Pharmacy', 'Dispatches Lab / Radiology Orders'],
  },
  {
    id: 'diagnostics',
    step: '03',
    title: 'Diagnostics Execution',
    role: 'Lab & Radiology',
    icon: Microscope,
    summary: 'Samples move through barcode accessioning, bench processing, and imaging suites with STAT priority visibility.',
    emits: ['Flags Rejected Specimens', 'Releases Verified Reports to Doctor'],
  },
  {
    id: 'pharmacy',
    step: '04',
    title: 'FEFO Pharmacy Issue',
    role: 'Pharmacist',
    icon: Pill,
    summary: 'Dispensary issues prescribed formulations using First-Expiry-First-Out batches while guarding against expired stock.',
    emits: ['Updates Batch Ledger Stock', 'Generates Medication Charges'],
  },
  {
    id: 'billing',
    step: '05',
    title: 'POS Till & GL Posting',
    role: 'Cashier & Accountant',
    icon: IndianRupee,
    summary: 'Cashier settles outpatient/IPD folios against open register shifts; Accountant reconciles shifts, expenses, and GL.',
    emits: ['Tracks Cash vs Card/UPI', 'Maintains Trial Balance & A/R'],
  },
];

function useInView<T extends HTMLElement>(threshold = 0.14): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, visible];
}

export const LandingView: React.FC = () => {
  const { token, userRole } = useAuth();
  const navigate = useNavigate();

  const [activePreview, setActivePreview] = useState<PreviewRoleKey>('doctor');
  const [autoPlayPreview, setAutoPlayPreview] = useState<boolean>(true);
  const [activeFlowIndex, setActiveFlowIndex] = useState<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [flowRef, flowVisible] = useInView<HTMLElement>(0.12);
  const [rolesRef, rolesVisible] = useInView<HTMLElement>(0.12);
  const [modulesRef, modulesVisible] = useInView<HTMLElement>(0.12);
  const [onboardingRef, onboardingVisible] = useInView<HTMLElement>(0.12);

  // Auto-cycle preview roles smoothly every 4.5s unless paused or hovered
  useEffect(() => {
    if (!autoPlayPreview) return;
    const timer = setInterval(() => {
      setActivePreview((prev) => {
        const idx = PREVIEW_ORDER.indexOf(prev);
        return PREVIEW_ORDER[(idx + 1) % PREVIEW_ORDER.length];
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [autoPlayPreview]);

  const preview = ROLE_PREVIEWS[activePreview];
  const activeFlow = CONNECTED_FLOW_STEPS[activeFlowIndex];

  const toneBadgeClass: Record<'teal' | 'amber' | 'green' | 'sky', string> = {
    teal: 'badge badge-primary',
    amber: 'badge badge-warning',
    green: 'badge badge-success',
    sky: 'badge badge-info',
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 text-slate-900 hover:text-slate-900">
            <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0 transition-transform hover:scale-105">
              <Stethoscope size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-slate-900">
                  MEDORA 2.0
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-medora-pulse-dot" />
                  Clinical OS
                </span>
              </div>
              <div className="text-[11px] text-slate-500 hidden sm:block">
                Hospital &amp; Clinic Operations Platform
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-[13.5px] font-semibold text-slate-600">
            <a href="#lifecycle" className="hover:text-teal-700 transition-colors">
              Patient Journey
            </a>
            <a href="#workspaces" className="hover:text-teal-700 transition-colors">
              Role Workspaces
            </a>
            <a href="#modules" className="hover:text-teal-700 transition-colors">
              Clinical Modules
            </a>
            <a href="#onboarding" className="hover:text-teal-700 transition-colors">
              Onboarding
            </a>
            <Link to="/registration-status" className="hover:text-teal-700 transition-colors">
              Track Status
            </Link>
          </nav>

          <div className="hidden sm:flex items-center gap-2.5">
            {token ? (
              <button
                type="button"
                onClick={() => navigate(getDefaultRouteForRole(userRole))}
                className="btn btn-primary group"
                style={{ fontSize: 13 }}
              >
                <span>Open Dashboard</span>
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </button>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary" style={{ fontSize: 13 }}>
                  Staff Sign In
                </Link>
                <Link to="/register-organization" className="btn btn-primary group" style={{ fontSize: 13 }}>
                  <span>Register Facility</span>
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 flex flex-col gap-3 animate-medora-panel">
            <a
              href="#lifecycle"
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm font-semibold text-slate-700 py-1"
            >
              Patient Journey
            </a>
            <a
              href="#workspaces"
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm font-semibold text-slate-700 py-1"
            >
              Role Workspaces
            </a>
            <a
              href="#modules"
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm font-semibold text-slate-700 py-1"
            >
              Clinical Modules
            </a>
            <Link
              to="/registration-status"
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm font-semibold text-slate-700 py-1"
            >
              Track Application Status
            </Link>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
              {token ? (
                <button
                  type="button"
                  onClick={() => navigate(getDefaultRouteForRole(userRole))}
                  className="btn btn-primary w-full"
                >
                  Open Dashboard
                </button>
              ) : (
                <>
                  <Link to="/login" className="btn btn-secondary flex-1">
                    Staff Sign In
                  </Link>
                  <Link to="/register-organization" className="btn btn-primary flex-1">
                    Register Facility
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* HERO SECTION WITH SUBTLE CLINICAL ARCHITECTURAL DOT PATTERN */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-white">
          {/* Subtle crisp SVG dot pattern backdrop (zero CSS gradients) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-slate-200/70"
          >
            <defs>
              <pattern id="medora-hero-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.2" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#medora-hero-dots)" />
          </svg>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold tracking-wide uppercase mb-5 animate-medora-fade-up"
              >
                <Sparkles size={13} className="text-teal-700" />
                <span>Clinic · Polyclinic · Multi-Campus Hospital OS</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold text-slate-900 tracking-tight leading-[1.13] animate-medora-fade-up"
                style={{ animationDelay: '70ms' }}
              >
                One unified hospital platform.{' '}
                <span className="text-teal-700">Distinct workspaces</span> for every clinical team.
              </h1>

              <p
                className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl animate-medora-fade-up"
                style={{ animationDelay: '140ms' }}
              >
                Connect front-desk check-in, doctor SOAP consultations, inpatient nursing stations,
                FEFO pharmacy inventory, LIS lab diagnostics, radiology suites, cashier POS tills,
                and general ledger accounting under role-scoped RBAC.
              </p>

              <div
                className="mt-7 flex flex-wrap items-center gap-3 animate-medora-fade-up"
                style={{ animationDelay: '210ms' }}
              >
                {token ? (
                  <button
                    type="button"
                    onClick={() => navigate(getDefaultRouteForRole(userRole))}
                    className="btn btn-primary group"
                    style={{ minHeight: 46, padding: '10px 22px', fontSize: 14.5 }}
                  >
                    <span>Continue to Your Workspace</span>
                    <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                  </button>
                ) : (
                  <>
                    <Link
                      to="/register-organization"
                      className="btn btn-primary group"
                      style={{ minHeight: 46, padding: '10px 22px', fontSize: 14.5 }}
                    >
                      <span>Register Your Hospital</span>
                      <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                    </Link>
                    <Link
                      to="/login"
                      className="btn btn-secondary"
                      style={{ minHeight: 46, padding: '10px 20px', fontSize: 14.5 }}
                    >
                      <span>Staff Portal Sign In</span>
                    </Link>
                  </>
                )}
              </div>

              <div
                className="mt-4 animate-medora-fade-up"
                style={{ animationDelay: '250ms' }}
              >
                <Link
                  to="/registration-status"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 group"
                >
                  <Search size={13} />
                  <span>Already submitted an organization request? Track live status</span>
                  <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              {/* Crisp Metric Bar */}
              <div
                className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4 animate-medora-fade-up"
                style={{ animationDelay: '300ms' }}
              >
                <div>
                  <div className="text-xl font-extrabold text-slate-900 tabular-nums">11 Roles</div>
                  <div className="text-xs text-slate-500">Tailored cockpits</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-teal-700 tabular-nums">RBAC + MFA</div>
                  <div className="text-xs text-slate-500">Role-scoped guard</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-slate-900 tabular-nums">FEFO &amp; GL</div>
                  <div className="text-xs text-slate-500">Pharmacy &amp; ledger</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-slate-900 tabular-nums">Multi-Site</div>
                  <div className="text-xs text-slate-500">Branch federation</div>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase: Hero Photography + Interactive Live Role Console */}
            <div
              className="lg:col-span-6 relative flex flex-col gap-3.5 animate-medora-fade-up"
              style={{ animationDelay: '160ms' }}
              onMouseEnter={() => setAutoPlayPreview(false)}
            >
              {/* Floating Top-Right Telemetry Chip */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-sm text-[11.5px] font-semibold text-slate-700 absolute -top-3.5 right-4 z-10 animate-medora-float">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-medora-pulse-dot" />
                <span>Live Role Architecture Preview</span>
              </div>

              {/* Editorial Clinical Collaboration Image */}
              <div className="group relative rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100 aspect-[16/7]">
                <img
                  src="/images/hero-clinic-team.jpg"
                  alt="Doctor and nurse collaborating on a clinical tablet inside a modern hospital corridor"
                  className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-semibold text-slate-800 shadow-xs">
                  Connected OPD, Ward &amp; Diagnostics
                </div>
              </div>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 sm:p-5 shadow-md">
                <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Workspace Switcher
                    </span>
                    <button
                      type="button"
                      onClick={() => setAutoPlayPreview((p) => !p)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-[10.5px] font-semibold text-slate-600 hover:border-teal-700"
                      title={autoPlayPreview ? 'Pause auto-tour' : 'Resume auto-tour'}
                    >
                      {autoPlayPreview ? <Pause size={10} /> : <Play size={10} />}
                      <span>{autoPlayPreview ? 'Auto' : 'Paused'}</span>
                    </button>
                  </div>
                  <span className="badge badge-primary">{preview.badge}</span>
                </div>

                {/* Role Tabs */}
                <div className="flex flex-wrap gap-1.5 mb-3.5">
                  {PREVIEW_ORDER.map((roleKey) => (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => {
                        setActivePreview(roleKey);
                        setAutoPlayPreview(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        activePreview === roleKey
                          ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-teal-700'
                      }`}
                    >
                      {ROLE_PREVIEWS[roleKey].label}
                    </button>
                  ))}
                </div>

                {/* Animated Preview Card */}
                <div
                  key={activePreview}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-medora-panel"
                >
                  {/* Auto-cycle progress bar */}
                  {autoPlayPreview && (
                    <div className="h-0.5 w-full bg-slate-100 overflow-hidden">
                      <div className="h-full w-full bg-teal-700 animate-medora-timer" />
                    </div>
                  )}

                  <div className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{preview.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{preview.subtitle}</div>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-right">
                        <div className="text-[10px] font-bold uppercase text-teal-700">
                          {preview.highlightLabel}
                        </div>
                        <div className="text-xs font-bold text-slate-900 mt-0.5">
                          {preview.highlightValue}
                        </div>
                      </div>
                    </div>

                    {/* Mini progress strip */}
                    <div className="mt-3 mb-2">
                      <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1">
                        <span>{preview.metricLabel}</span>
                        <span className="text-teal-700 tabular-nums">{preview.metricPct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-teal-700 transition-all duration-500"
                          style={{ width: `${preview.metricPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Preview Rows */}
                    <div className="divide-y divide-slate-200 mt-2">
                      {preview.rows.map((row, idx) => (
                        <div
                          key={idx}
                          className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 px-1.5 -mx-1.5 rounded-lg transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {row.col1}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{row.col2}</div>
                          </div>
                          <span className={`${toneBadgeClass[row.tone]} shrink-0`}>{row.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE CONNECTED CARE LIFECYCLE */}
        <section
          id="lifecycle"
          ref={flowRef}
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 reveal-block ${
            flowVisible ? 'is-visible' : ''
          }`}
        >
          <div className="max-w-2xl mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
              End-to-End Clinical Handoff
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              Click any stage to trace how departments stay synchronized
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Every action at reception, consultation, diagnostics, or dispensary updates downstream
              queues immediately without duplicate entry.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
            {CONNECTED_FLOW_STEPS.map((node, index) => {
              const Icon = node.icon;
              const isSelected = activeFlowIndex === index;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setActiveFlowIndex(index)}
                  className={`text-left rounded-xl border p-4 transition-all ${
                    isSelected
                      ? 'bg-teal-700 text-white border-teal-700 shadow-md -translate-y-0.5'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-teal-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold tabular-nums ${
                        isSelected ? 'text-teal-100' : 'text-teal-700'
                      }`}
                    >
                      STAGE {node.step}
                    </span>
                    <Icon size={16} className={isSelected ? 'text-teal-100' : 'text-slate-400'} />
                  </div>
                  <div className="text-sm font-bold mt-1.5">{node.title}</div>
                  <div
                    className={`text-[11.5px] mt-0.5 ${
                      isSelected ? 'text-teal-100' : 'text-slate-500'
                    }`}
                  >
                    {node.role}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Flow Detail Card */}
          <div
            key={activeFlow.id}
            className="bg-white border border-slate-200 border-l-4 border-l-teal-700 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 animate-medora-panel"
          >
            <div className="max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Stage {activeFlow.step} · {activeFlow.role}
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">{activeFlow.title}</h3>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">{activeFlow.summary}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeFlow.emits.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold"
                >
                  <ClipboardCheck size={13} className="text-teal-700" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ROLE FAMILIES SHOWCASE */}
        <section
          id="workspaces"
          ref={rolesRef}
          className={`border-y border-slate-200 bg-white reveal-block ${
            rolesVisible ? 'is-visible' : ''
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="max-w-2xl mb-8">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Role-Specific Design Philosophy
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
                11 distinct operational workspaces — never a one-size template
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="group bg-[#F8FAFC] border border-slate-200 rounded-xl overflow-hidden landing-card-hover flex flex-col">
                <div className="relative aspect-video overflow-hidden bg-slate-100 border-b border-slate-200">
                  <img
                    src="/images/card-clinical-care.jpg"
                    alt="Doctor consulting with a patient in a bright outpatient clinic"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 flex-1">
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                      <Stethoscope size={16} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">Clinical Care Teams</h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>Doctors</strong> work from a split-pane queue with Next Patient Focus,
                    vitals tags, and SOAP completion rings. <strong>Nurses</strong> manage ward
                    occupancy bars and housekeeping bed turnarounds. <strong>Receptionists</strong>{' '}
                    coordinate live lobby check-ins alongside real-time doctor slot availability.
                  </p>
                </div>
              </div>

              <div className="group bg-[#F8FAFC] border border-slate-200 rounded-xl overflow-hidden landing-card-hover flex flex-col">
                <div className="relative aspect-video overflow-hidden bg-slate-100 border-b border-slate-200">
                  <img
                    src="/images/card-diagnostics-lab.jpg"
                    alt="Laboratory technologist handling a barcoded sample tube beside a microscope"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 flex-1">
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
                      <Microscope size={16} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">Diagnostics &amp; Imaging</h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>Laboratorists</strong> oversee a 4-stage specimen funnel with barcode
                    tube accessioning and STAT assay prioritization. <strong>Radiologists</strong>{' '}
                    navigate XR, CT, MRI, Ultrasound, and Mammography reading pipelines from
                    scan suite acquisition through verified impression sign-off.
                  </p>
                </div>
              </div>

              <div className="group bg-[#F8FAFC] border border-slate-200 rounded-xl overflow-hidden landing-card-hover flex flex-col">
                <div className="relative aspect-video overflow-hidden bg-slate-100 border-b border-slate-200">
                  <img
                    src="/images/card-pharmacy-ops.jpg"
                    alt="Pharmacist verifying prescription packages at a bright hospital dispensary counter"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 flex-1">
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                      <IndianRupee size={16} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">Dispensary, Finance &amp; Admin</h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>Pharmacists</strong> pair e-Rx queues with FEFO 30-day batch expiry
                    radars. <strong>Cashiers &amp; Accountants</strong> manage POS tills, invoices,
                    and GL journals. <strong>HR &amp; Admins</strong> track department staffing,
                    facility capacity, and multi-campus benchmarks.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CORE PLATFORM SUBSYSTEMS */}
        <section
          id="modules"
          ref={modulesRef}
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 reveal-block ${
            modulesVisible ? 'is-visible' : ''
          }`}
        >
          <div className="max-w-2xl mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Verified Enterprise Modules
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              Comprehensive clinical &amp; administrative subsystems
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Users,
                title: 'Outpatient & Consultations',
                desc: 'MRN central registry, walk-in booking, triage vitals, SOAP charting, sign-off locking, and structured amendment history.',
              },
              {
                icon: Pill,
                title: 'Pharmacy & FEFO Inventory',
                desc: 'Medicine formulary, expiry batch quarantine, 30-day alerts, low-stock monitoring, GRN goods receipt, and stock ledger adjustments.',
              },
              {
                icon: Radio,
                title: 'Laboratory & Radiology',
                desc: 'Order requisitions, barcode sample accessioning, STAT queuing, parameter validation, and multi-modality imaging workflows.',
              },
              {
                icon: BedDouble,
                title: 'Inpatient Ward & Beds',
                desc: 'Ward setup, bed availability tracking, housekeeping status release (CLEANING to AVAILABLE), admissions, and discharge folios.',
              },
              {
                icon: FileText,
                title: 'POS Register & General Ledger',
                desc: 'Cash drawer shifts, split tenders, outstanding invoices, expense voucher approvals, chart of accounts, and posted journals.',
              },
              {
                icon: Layers,
                title: 'Multi-Branch & BI Analytics',
                desc: 'Branch-scoped views, comparative campus revenue tables, staff invitation onboarding, and notification delivery monitoring.',
              },
            ].map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="p-5 rounded-xl border border-slate-200 bg-white landing-card-hover flex flex-col gap-2.5"
                  style={{ transitionDelay: `${idx * 35}ms` }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                      <Icon size={17} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{mod.title}</h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* FOUR-STEP ORGANIZATION ONBOARDING */}
        <section
          id="onboarding"
          ref={onboardingRef}
          className={`border-t border-slate-200 bg-white reveal-block ${
            onboardingVisible ? 'is-visible' : ''
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Guided Facility Provisioning
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
                  Launch your clinic or hospital in four clear steps
                </h2>
              </div>
              <Link to="/register-organization" className="btn btn-primary group" style={{ fontSize: 13 }}>
                <span>Start Organization Registration</span>
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  step: '01',
                  icon: Building2,
                  title: 'Submit Facility Application',
                  desc: 'Select Clinic, Polyclinic, Diagnostic Center, or Hospital Network edition with facility details.',
                },
                {
                  step: '02',
                  icon: CheckCircle2,
                  title: 'Verify Admin Email',
                  desc: 'Validate your primary administrator email address using the verification token workflow.',
                },
                {
                  step: '03',
                  icon: ShieldCheck,
                  title: 'Track Approval Live',
                  desc: 'Check real-time review and provisioning status anytime using your registration reference ID.',
                },
                {
                  step: '04',
                  icon: Activity,
                  title: 'Configure & Go Live',
                  desc: 'Complete the facility onboarding checklist, invite team members, and begin clinical care.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="bg-[#F8FAFC] border border-slate-200 border-t-4 border-t-teal-700 rounded-xl p-5 landing-card-hover"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-extrabold text-teal-700 tabular-nums">
                        STEP {item.step}
                      </span>
                      <Icon size={16} className="text-slate-400" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* BOTTOM CTA CONVERSION CARD */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="bg-slate-900 text-white rounded-xl p-7 sm:p-10 border border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-lg">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-300 mb-2">
                <Clock size={13} />
                <span>Ready for Clinical &amp; Operational Excellence</span>
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-white">
                Bring speed and clarity to every ward, lab, and counter.
              </h2>
              <p className="text-sm text-slate-300 mt-2">
                Sign in with your assigned staff account or register a new healthcare organization to
                provision your campus workspace.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/login"
                className="btn bg-teal-600 hover:bg-teal-500 text-white border border-teal-500"
                style={{ fontSize: 13.5 }}
              >
                Staff Portal Sign In
              </Link>
              <Link
                to="/register-organization"
                className="btn bg-white hover:bg-slate-100 text-slate-900 border border-white"
                style={{ fontSize: 13.5 }}
              >
                Register Organization
              </Link>
              <Link
                to="/registration-status"
                className="btn bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
                style={{ fontSize: 13.5 }}
              >
                Track Status
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Stethoscope size={14} className="text-teal-700" />
            <span>Medora 2.0 Hospital &amp; Clinical Operations Platform</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/login" className="hover:text-teal-700">
              Sign In
            </Link>
            <Link to="/register-organization" className="hover:text-teal-700">
              Register Facility
            </Link>
            <Link to="/registration-status" className="hover:text-teal-700">
              Registration Status
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
