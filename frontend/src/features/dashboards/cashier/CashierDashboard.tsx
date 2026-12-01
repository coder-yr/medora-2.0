import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Lock,
  Unlock,
  Receipt,
  CheckCircle2,
  ArrowRight,
  MinusCircle,
  CreditCard,
  Calendar,
  X,
  Activity,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { SegmentedBar, QuickActionRow } from '../components/DashboardVisuals';
import type { CashierShift, CashDrawer } from '../../../types/cashier';

interface InvoiceQueueItem {
  id: string;
  invoiceNumber: string;
  date: string;
  grossTotal: number;
  balance: number;
  paymentStatus: string;
  careSetting?: string;
  patient?: {
    id: string;
    patientId: string;
    name: string;
    phone?: string;
  } | null;
}

export const CashierDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [activeShift, setActiveShift] = useState<CashierShift | null>(null);
  const [drawers, setDrawers] = useState<CashDrawer[]>([]);
  const [unpaidInvoices, setUnpaidInvoices] = useState<InvoiceQueueItem[]>([]);

  // Open Shift Modal State
  const [showOpenModal, setShowOpenModal] = useState<boolean>(false);
  const [openingFloat, setOpeningFloat] = useState<string>('0');
  const [selectedDrawerId, setSelectedDrawerId] = useState<string>('');
  const [openingNotes, setOpeningNotes] = useState<string>('');
  const [modalLoading, setModalLoading] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchCashierData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [shiftRes, drawersRes, invRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/cashier/shifts/active`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/cashier/drawers`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/invoices?show=outstanding&limit=15`, { headers }).then((r) => r.json()),
      ]);

      if (shiftRes.success && shiftRes.data) {
        setActiveShift(shiftRes.data);

        const [txRes] = await Promise.all([
          fetch(`${apiBaseUrl}/api/v1/cashier/shifts/${shiftRes.data.id}/totals`, { headers }).then((r) =>
            r.json(),
          ),
          fetch(`${apiBaseUrl}/api/v1/cashier/shifts`, { headers }).catch(() => null),
        ]);

        if (txRes.success && txRes.data) {
          setActiveShift((prev) => (prev ? { ...prev, liveTotals: txRes.data } : null));
        }
      } else {
        setActiveShift(null);
      }

      if (drawersRes.success) {
        const dList = Array.isArray(drawersRes.data) ? drawersRes.data : drawersRes.data?.items || [];
        setDrawers(dList);
        setSelectedDrawerId((prev) => prev || (dList.length > 0 ? String(dList[0].id) : ''));
      }

      if (invRes.success) {
        const list = Array.isArray(invRes.data)
          ? invRes.data
          : invRes.data?.data || invRes.data?.items || [];
        setUnpaidInvoices(list);
      }
    } catch {
      setError('Unable to reach cashier point-of-sale services.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl]);

  useEffect(() => {
    fetchCashierData();
  }, [fetchCashierData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchCashierData();
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setModalLoading(true);
    setModalError(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/cashier/shifts/open`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          openingCash: Number(openingFloat) || 0,
          cashDrawerId: selectedDrawerId ? Number(selectedDrawerId) : undefined,
          notes: openingNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setShowOpenModal(false);
        setOpeningFloat('0');
        setOpeningNotes('');
        await fetchCashierData();
      } else {
        setModalError(data.error?.message || data.message || 'Failed to open cashier shift.');
      }
    } catch {
      setModalError('Network error attempting to open shift.');
    } finally {
      setModalLoading(false);
    }
  };

  const totalOutstandingBalance = useMemo(
    () => unpaidInvoices.reduce((sum, inv) => sum + Number(inv.balance || 0), 0),
    [unpaidInvoices],
  );

  const expectedCash = activeShift?.liveTotals
    ? Number(activeShift.liveTotals.expectedCash || 0)
    : activeShift
      ? Number(activeShift.openingCash || 0)
      : 0;
  const cashInflow = Number(activeShift?.liveTotals?.cashInflow || 0);
  const cardTotal = Number(activeShift?.liveTotals?.cardTotal || 0);
  const cashOutflow = Number(activeShift?.liveTotals?.cashOutflow || 0);
  const totalCollected = Number(activeShift?.liveTotals?.totalCollected || 0);

  return (
    <div className="flex flex-col gap-5 pb-8">
      <DashboardHeader
        title="Point-of-Sale & Register Till"
        subtitle="Cash drawer shift control, fast invoice collection, digital receipts, and register reconciliation"
        userName={currentUser?.name || 'Cashier'}
        userRole="Cashier POS"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={IndianRupee}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <div className="flex flex-wrap gap-2">
            {!activeShift ? (
              <button
                type="button"
                onClick={() => setShowOpenModal(true)}
                className="btn btn-primary"
                style={{ fontSize: 13 }}
              >
                <Unlock size={15} />
                <span>Open Shift Drawer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/cashier')}
                className="btn btn-primary"
                style={{ fontSize: 13 }}
              >
                <CreditCard size={15} />
                <span>Open POS Terminal</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/cashier')}
              className="btn btn-secondary"
              style={{ fontSize: 13 }}
            >
              <Calendar size={15} />
              <span>Day Book Report</span>
            </button>
          </div>
        }
      />

      {error && (
        <DashboardErrorState title="Cashier POS Service Error" message={error} onRetry={fetchCashierData} />
      )}

      {/* Hero POS Register Banner */}
      {loading ? (
        <div className="h-32 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : activeShift ? (
        <div className="bg-white border border-slate-200 border-l-4 border-l-teal-700 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2">
              <span className="badge badge-success">
                <Unlock size={11} /> SHIFT OPEN
              </span>
              <span className="text-xs font-bold text-slate-500 tabular-nums">
                #{activeShift.shiftNumber}
              </span>
            </div>
            <div className="text-lg font-extrabold text-slate-900 mt-1.5">
              {activeShift.cashDrawer?.name || 'Main POS Drawer'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Opened at{' '}
              {new Date(activeShift.openedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              • Opening Float ₹{Number(activeShift.openingCash).toLocaleString()}
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200">
              <div className="text-[11px] font-semibold text-teal-800">Expected Cash</div>
              <div className="text-lg font-extrabold text-teal-900 mt-0.5 tabular-nums">
                ₹{expectedCash.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500">Shift Collections</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                ₹{totalCollected.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500">Transactions</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {activeShift.liveTotals?.transactionCount ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-[11px] font-semibold text-amber-800">Pending Invoices</div>
              <div className="text-lg font-extrabold text-amber-800 mt-0.5 tabular-nums">
                {unpaidInvoices.length}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 border-l-4 border-l-amber-600 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Lock size={20} />
            </div>
            <div>
              <div className="text-sm font-bold text-amber-950">
                Register Closed — Open Cashier Shift to Accept Payments
              </div>
              <div className="text-xs text-amber-800 mt-0.5">
                Declare opening cash float and select your physical drawer before processing patient settlements.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowOpenModal(true)}
            className="btn btn-primary"
            style={{ fontSize: 13 }}
          >
            <Unlock size={15} />
            <span>Open Shift Now</span>
          </button>
        </div>
      )}

      {/* Main Split: 7 Col Payment Queue / 5 Col Till Breakdown & Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: POS Patient Folios */}
        <div className="xl:col-span-7">
          <DashboardSection
            title="Outstanding Patient Folios"
            subtitle={`Total balance due across queue: ₹${totalOutstandingBalance.toLocaleString()}`}
            icon={Receipt}
            badge={`${unpaidInvoices.length} folios`}
            noPadding
            action={
              <button
                type="button"
                onClick={() => navigate('/billing')}
                className="btn btn-secondary btn-sm"
              >
                Search All Invoices
              </button>
            }
          >
            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3, 4].map((r) => (
                  <div key={r} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : unpaidInvoices.length === 0 ? (
              <DashboardEmptyState
                title="No pending invoices in queue"
                description="Newly generated outpatient, diagnostic, or inpatient invoices will appear here for collection."
                icon={CheckCircle2}
                actionText="Refresh Folios"
                onAction={handleManualRefresh}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Invoice #</th>
                      <th>Patient & MRN</th>
                      <th>Setting</th>
                      <th>Gross</th>
                      <th>Balance Due</th>
                      <th style={{ textAlign: 'right' }}>Collect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unpaidInvoices.slice(0, 10).map((inv) => (
                      <tr key={inv.id}>
                        <td className="font-bold text-teal-700 tabular-nums">
                          #{inv.invoiceNumber || inv.id}
                        </td>
                        <td>
                          <div className="font-semibold text-slate-900">
                            {inv.patient?.name || 'Walk-in Patient'}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            MRN #{inv.patient?.patientId || 'N/A'}
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-neutral">{inv.careSetting || 'OPD'}</span>
                        </td>
                        <td className="text-slate-600 tabular-nums">
                          ₹{Number(inv.grossTotal || 0).toLocaleString()}
                        </td>
                        <td className="font-bold text-red-600 tabular-nums">
                          ₹{Number(inv.balance || 0).toLocaleString()}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => (!activeShift ? setShowOpenModal(true) : navigate('/cashier'))}
                            className="btn btn-primary btn-sm"
                          >
                            <span>Collect</span>
                            <ArrowRight size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DashboardSection>
        </div>

        {/* Right 5 Cols: Shift Tender Mix & POS Shortcuts */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          <DashboardSection
            title="Shift Tender Mix & Cash Reconciliation"
            subtitle="Live breakdown of cash inflows, card payments, and payouts"
            icon={IndianRupee}
          >
            {activeShift ? (
              <div className="flex flex-col gap-4">
                <SegmentedBar
                  height={10}
                  segments={[
                    { key: 'cash', label: 'Cash Sales', value: cashInflow, color: '#0F766E' },
                    { key: 'card', label: 'Card / UPI', value: cardTotal, color: '#0369A1' },
                    { key: 'out', label: 'Payouts', value: cashOutflow, color: '#DC2626' },
                  ]}
                />

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-slate-50/70 px-3.5 text-[13px] tabular-nums">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Opening Float</span>
                    <strong className="text-slate-900">
                      ₹{Number(activeShift.openingCash).toLocaleString()}
                    </strong>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Cash Inflow</span>
                    <strong className="text-emerald-700">+₹{cashInflow.toLocaleString()}</strong>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Card & Digital Collections</span>
                    <strong className="text-sky-700">₹{cardTotal.toLocaleString()}</strong>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-600">Petty Cash Payouts</span>
                    <strong className="text-red-600">-₹{cashOutflow.toLocaleString()}</strong>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/cashier')}
                    className="btn btn-primary flex-1"
                    style={{ fontSize: 12.5 }}
                  >
                    POS Workspace
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/cashier')}
                    className="btn btn-secondary flex-1"
                    style={{ fontSize: 12.5 }}
                  >
                    Close Shift
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-5 text-center">
                <Lock size={30} className="text-slate-400 mx-auto mb-2" />
                <div className="text-sm font-bold text-slate-800">No Active Register Session</div>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Open a shift drawer to track cash & card collections in real time.
                </p>
                <button
                  type="button"
                  onClick={() => setShowOpenModal(true)}
                  className="btn btn-primary w-full"
                  style={{ fontSize: 13 }}
                >
                  Open Cashier Shift
                </button>
              </div>
            )}
          </DashboardSection>

          <DashboardSection title="POS Terminal Actions" icon={Activity}>
            <div className="flex flex-col gap-2">
              <QuickActionRow
                icon={Receipt}
                label="Collect POS Payment"
                description="Settle patient bills via cash, card or UPI"
                onClick={() => navigate('/cashier')}
                tone="teal"
              />
              <QuickActionRow
                icon={MinusCircle}
                label="Record Petty Cash Payout"
                description="Authorized register cash disbursements"
                onClick={() => navigate('/cashier')}
                tone="warning"
              />
              <QuickActionRow
                icon={CreditCard}
                label="All Patient Invoices"
                description="Inspect billing folios & itemized charges"
                onClick={() => navigate('/billing')}
                tone="info"
              />
              <QuickActionRow
                icon={Calendar}
                label="Day Book & Shift History"
                description="Review closed registers & audit slips"
                onClick={() => navigate('/cashier')}
                tone="success"
              />
            </div>
          </DashboardSection>
        </div>
      </div>

      {/* MODAL: Open Cashier Shift */}
      {showOpenModal && (
        <div className="modal-backdrop">
          <div className="modal-dialog w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Unlock size={18} />
                </div>
                <h3 className="m-0 text-base font-bold text-slate-900">Open Cashier Shift</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOpenModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="px-3 py-2 bg-red-50 border border-red-200 text-red-800 rounded-lg text-xs mb-3.5">
                {modalError}
              </div>
            )}

            <form onSubmit={handleOpenShift}>
              <div className="form-group">
                <label className="form-label">Select Physical Cash Drawer *</label>
                <select
                  className="form-select"
                  value={selectedDrawerId}
                  onChange={(e) => setSelectedDrawerId(e.target.value)}
                  required
                >
                  {drawers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                  {drawers.length === 0 && <option value="">Default POS Drawer #1</option>}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Opening Cash Float (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  value={openingFloat}
                  onChange={(e) => setOpeningFloat(e.target.value)}
                  placeholder="e.g. 5000"
                  required
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Starting physical cash in drawer before transactions begin.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Opening Notes (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  value={openingNotes}
                  onChange={(e) => setOpeningNotes(e.target.value)}
                  placeholder="e.g. Morning OPD shift, float verified"
                />
              </div>

              <div className="flex gap-2.5 justify-end mt-5">
                <button
                  type="button"
                  onClick={() => setShowOpenModal(false)}
                  className="btn btn-secondary"
                  disabled={modalLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={modalLoading}>
                  {modalLoading ? 'Opening...' : 'Confirm & Open Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
