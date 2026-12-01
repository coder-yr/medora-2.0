import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CreditCard,
  IndianRupee,
  TrendingUp,
  CheckCircle2,
  Clock,
  BookOpen,
  PieChart,
  Scale,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { ProgressBar, SegmentedBar, QuickActionRow } from '../components/DashboardVisuals';
import type { DashboardMetrics as AccountingMetrics, JournalEntry, Expense } from '../../../types/accounting';
import type { CashierShift } from '../../../types/cashier';
import type { ExecutiveOverviewData } from '../../../types/dashboard';

interface InvoiceListItem {
  id: string;
  invoiceNumber: string;
  date: string;
  grossTotal: number;
  balance: number;
  paymentStatus: string;
  patient?: {
    id: string;
    patientId: string;
    name: string;
  } | null;
}

export const AccountantDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [accountingMetrics, setAccountingMetrics] = useState<AccountingMetrics | null>(null);
  const [overview, setOverview] = useState<ExecutiveOverviewData | null>(null);
  const [unpaidInvoices, setUnpaidInvoices] = useState<InvoiceListItem[]>([]);
  const [pendingShifts, setPendingShifts] = useState<CashierShift[]>([]);
  const [pendingExpenses, setPendingExpenses] = useState<Expense[]>([]);
  const [recentJournals, setRecentJournals] = useState<JournalEntry[]>([]);

  const [activeQueueTab, setActiveQueueTab] = useState<'invoices' | 'shifts' | 'journals' | 'expenses'>(
    'invoices',
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchFinancialData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [accRes, overviewRes, invRes, shiftsRes, expRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/accounting/dashboard`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/dashboard/overview?period=today`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/invoices?show=outstanding&limit=15`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/cashier/shifts?status=CLOSED`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/accounting/expenses?status=SUBMITTED`, { headers }).then((r) => r.json()),
      ]);

      if (accRes.success && accRes.data) {
        setAccountingMetrics(accRes.data);
        if (accRes.data.recentJournals) {
          setRecentJournals(accRes.data.recentJournals);
        }
      }

      if (overviewRes.success && overviewRes.data) {
        setOverview(overviewRes.data);
      }

      if (invRes.success) {
        const list = Array.isArray(invRes.data)
          ? invRes.data
          : invRes.data?.data || invRes.data?.items || [];
        setUnpaidInvoices(list);
      }

      if (shiftsRes.success) {
        const sList = Array.isArray(shiftsRes.data)
          ? shiftsRes.data
          : shiftsRes.data?.items || shiftsRes.data?.data || [];
        setPendingShifts(sList);
      }

      if (expRes.success) {
        const eList = Array.isArray(expRes.data)
          ? expRes.data
          : expRes.data?.items || expRes.data?.data || [];
        setPendingExpenses(eList);
      }
    } catch {
      setError('Unable to load financial accounting services. Verify financial authorizations.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl]);

  useEffect(() => {
    fetchFinancialData();
  }, [fetchFinancialData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchFinancialData();
  };

  const totalCollectionsToday = useMemo(() => {
    if (!overview?.financial) return 0;
    return (overview.financial.cashCollections || 0) + (overview.financial.nonCashCollections || 0);
  }, [overview]);

  const revMonth = accountingMetrics?.totalRevenueMonth ?? 0;
  const expMonth = accountingMetrics?.totalExpenseMonth ?? 0;
  const netSurplus = accountingMetrics?.netSurplusMonth ?? 0;
  const liquidity = accountingMetrics?.totalLiquidity ?? 0;
  const receivables =
    accountingMetrics?.totalReceivables ?? overview?.financial?.accountsReceivable ?? 0;
  const pendingExpCount = accountingMetrics?.pendingExpensesCount ?? pendingExpenses.length;

  return (
    <div className="flex flex-col gap-5 pb-8">
      <DashboardHeader
        title="Financial Control & General Ledger"
        subtitle="Hospital P&L statement tracking, accounts receivable, cashier reconciliation, and GL journals"
        userName={currentUser?.name || 'Accountant'}
        userRole="Accountant"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={CreditCard}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/billing')}
              className="btn btn-secondary"
              style={{ fontSize: 13 }}
            >
              <Receipt size={15} />
              <span>Billing & Folios</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/accounting')}
              className="btn btn-primary"
              style={{ fontSize: 13 }}
            >
              <BookOpen size={15} />
              <span>General Ledger</span>
            </button>
          </div>
        }
      />

      {pendingShifts.length > 0 && (
        <DashboardAlert
          type="warning"
          title={`Cashier Reconciliation Required: ${pendingShifts.length} closed shift(s) pending`}
          message="Closed POS drawer shifts require supervisor verification and deposit sign-off."
          actionText="Review Cashier Shifts"
          onAction={() => navigate('/cashier')}
        />
      )}

      {error && (
        <DashboardErrorState title="Financial Ledger Error" message={error} onRetry={fetchFinancialData} />
      )}

      {/* 3 Financial Statement Summary Blocks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Statement 1: Monthly Income & Operating Cost */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
              <span>Month-to-Date P&amp;L (GL)</span>
              <TrendingUp size={15} className="text-teal-700" />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3 tabular-nums">
              <div>
                <div className="text-[11px] text-slate-500">Revenue Posted</div>
                <div className="text-lg font-extrabold text-slate-900">
                  {loading ? '—' : `₹${revMonth.toLocaleString()}`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Operating Expenses</div>
                <div className="text-lg font-extrabold text-red-600">
                  {loading ? '—' : `₹${expMonth.toLocaleString()}`}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-200 space-y-2.5">
            <ProgressBar
              value={expMonth}
              max={Math.max(1, revMonth)}
              label="Cost-to-Revenue Ratio"
              sublabel={revMonth > 0 ? `${Math.round((expMonth / revMonth) * 100)}%` : '0%'}
              color={expMonth > revMonth ? '#DC2626' : '#0F766E'}
              height={6}
            />
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-emerald-900">Net Monthly Surplus</span>
              <strong className="text-sm font-extrabold text-emerald-800">
                ₹{netSurplus.toLocaleString()}
              </strong>
            </div>
          </div>
        </div>

        {/* Statement 2: Liquidity & Today's Cashflow */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
              <span>Liquidity &amp; Daily Collections</span>
              <IndianRupee size={15} className="text-emerald-700" />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3 tabular-nums">
              <div>
                <div className="text-[11px] text-slate-500">Cash &amp; Bank Liquidity</div>
                <div className="text-lg font-extrabold text-emerald-700">
                  {loading ? '—' : `₹${liquidity.toLocaleString()}`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Recognized Today</div>
                <div className="text-lg font-extrabold text-slate-900">
                  ₹{(overview?.financial?.recognizedRevenue ?? 0).toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200">
            <div className="text-[11px] font-semibold text-slate-500 mb-2">
              Collections Today: ₹{totalCollectionsToday.toLocaleString()}
            </div>
            <SegmentedBar
              height={8}
              segments={[
                {
                  key: 'cash',
                  label: 'Cash (₹)',
                  value: overview?.financial?.cashCollections ?? 0,
                  color: '#0F766E',
                },
                {
                  key: 'noncash',
                  label: 'Card/UPI (₹)',
                  value: overview?.financial?.nonCashCollections ?? 0,
                  color: '#0369A1',
                },
              ]}
            />
          </div>
        </div>

        {/* Statement 3: Receivables & Approval Exceptions */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
              <span>Receivables &amp; Pending Reviews</span>
              <Scale size={15} className="text-amber-600" />
            </div>
            <button
              type="button"
              onClick={() => setActiveQueueTab('invoices')}
              className="mt-2.5 text-left w-full group"
            >
              <div className="text-[11px] text-slate-500">Outstanding Receivables (A/R)</div>
              <div className="text-2xl font-extrabold text-slate-900 group-hover:text-teal-700 tabular-nums">
                {loading ? '—' : `₹${receivables.toLocaleString()}`}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {unpaidInvoices.length} unpaid billing folio(s)
              </div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setActiveQueueTab('shifts')}
              className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-left hover:border-amber-500 transition-colors"
            >
              <div className="text-[11px] font-semibold text-amber-900">Shifts to Verify</div>
              <div className="text-lg font-extrabold text-amber-800 tabular-nums mt-0.5">
                {pendingShifts.length || overview?.financial?.openOrPendingShifts || 0}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveQueueTab('expenses')}
              className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-left hover:border-teal-700 transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-600">Expense Vouchers</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                {pendingExpCount}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width Multi-Tab Reconciliation Ledger */}
      <DashboardSection
        title="Financial Control & Reconciliation Ledger"
        subtitle="Switch between open receivables, closed POS shifts, expense claims, and double-entry GL journals"
        icon={Scale}
        noPadding
        action={
          <div className="flex flex-wrap bg-slate-100 rounded-lg p-0.5">
            {(
              [
                { id: 'invoices', label: `Unpaid Invoices (${unpaidInvoices.length})` },
                { id: 'shifts', label: `Cashier Shifts (${pendingShifts.length})` },
                { id: 'expenses', label: `Expenses (${pendingExpenses.length})` },
                { id: 'journals', label: 'Recent Journals' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveQueueTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  activeQueueTab === tab.id
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      >
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((r) => (
              <div key={r} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : activeQueueTab === 'invoices' ? (
          unpaidInvoices.length === 0 ? (
            <DashboardEmptyState
              title="All patient billing folios are settled"
              description="No outstanding or overdue invoices remain in the A/R ledger."
              icon={CheckCircle2}
              actionText="Refresh Invoices"
              onAction={handleManualRefresh}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Patient &amp; MRN</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Balance Due</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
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
                      <td className="text-slate-500 tabular-nums">{inv.date || 'Recent'}</td>
                      <td className="font-semibold text-slate-800 tabular-nums">
                        ₹{Number(inv.grossTotal || 0).toLocaleString()}
                      </td>
                      <td className="font-bold text-red-600 tabular-nums">
                        ₹{Number(inv.balance || 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => navigate('/billing')}
                          className="btn btn-secondary btn-sm"
                        >
                          Inspect Folio
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeQueueTab === 'shifts' ? (
          pendingShifts.length === 0 ? (
            <DashboardEmptyState
              title="No closed cashier shifts pending review"
              description="Closed POS drawer shifts will appear here for supervisor reconciliation."
              icon={CheckCircle2}
              actionText="Refresh Shifts"
              onAction={handleManualRefresh}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Shift #</th>
                    <th>Cashier</th>
                    <th>Drawer</th>
                    <th>Expected Cash</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingShifts.slice(0, 10).map((shift) => (
                    <tr key={shift.id}>
                      <td className="font-bold text-teal-700 tabular-nums">{shift.shiftNumber}</td>
                      <td className="font-semibold text-slate-900">
                        {shift.cashier?.firstName} {shift.cashier?.lastName || shift.cashier?.login}
                      </td>
                      <td className="text-slate-600">
                        {shift.cashDrawer?.name || 'Main POS Drawer'}
                      </td>
                      <td className="font-bold text-emerald-700 tabular-nums">
                        ₹{Number(shift.expectedCash || 0).toLocaleString()}
                      </td>
                      <td>
                        <span className="badge badge-warning">
                          <Clock size={11} /> CLOSED (PENDING)
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => navigate('/cashier')}
                          className="btn btn-primary btn-sm"
                        >
                          Reconcile
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeQueueTab === 'expenses' ? (
          pendingExpenses.length === 0 ? (
            <DashboardEmptyState
              title="No expense claims awaiting approval"
              description="Submitted departmental expense vouchers appear here for review."
              icon={CheckCircle2}
              actionText="Refresh Expenses"
              onAction={handleManualRefresh}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Voucher #</th>
                    <th>Category &amp; Description</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingExpenses.slice(0, 10).map((exp) => (
                    <tr key={exp.id}>
                      <td className="font-bold text-teal-700 tabular-nums">
                        #{exp.expenseNumber || exp.id}
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900">{exp.description}</div>
                        <div className="text-[11px] text-slate-500">
                          Category: {exp.category?.name || 'General Operations'}
                        </div>
                      </td>
                      <td className="text-slate-500 tabular-nums">{exp.expenseDate}</td>
                      <td className="font-bold text-red-600 tabular-nums">
                        ₹{Number(exp.amount || 0).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => navigate('/accounting')}
                          className="btn btn-primary btn-sm"
                        >
                          Review Voucher
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : recentJournals.length === 0 ? (
          <DashboardEmptyState
            title="No recent journal entries"
            description="Double-entry journal vouchers posted across hospital modules will appear here."
            icon={BookOpen}
            actionText="Refresh Ledger"
            onAction={handleManualRefresh}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Journal #</th>
                  <th>Accounting Date</th>
                  <th>Description</th>
                  <th>Debit / Credit</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentJournals.slice(0, 10).map((j) => (
                  <tr key={j.id}>
                    <td className="font-bold text-teal-700 tabular-nums">{j.journalNumber}</td>
                    <td className="text-slate-500 tabular-nums">
                      {j.accountingDate ? j.accountingDate.split('T')[0] : 'Recent'}
                    </td>
                    <td className="font-medium text-slate-900">{j.description}</td>
                    <td className="font-bold text-emerald-700 tabular-nums">
                      ₹{Number(j.totalDebit || 0).toLocaleString()}
                    </td>
                    <td>
                      <span
                        className={`badge ${j.status === 'POSTED' ? 'badge-success' : 'badge-info'}`}
                      >
                        {j.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardSection>

      {/* Bottom Accounting Navigation Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <QuickActionRow
          icon={Receipt}
          label="Patient Invoices"
          description="Billing folios, adjustments & dues"
          onClick={() => navigate('/billing')}
          tone="teal"
        />
        <QuickActionRow
          icon={IndianRupee}
          label="Shift Approval"
          description="Verify cashier register settlements"
          onClick={() => navigate('/cashier')}
          tone="success"
        />
        <QuickActionRow
          icon={BookOpen}
          label="General Ledger"
          description="Chart of accounts & manual entries"
          onClick={() => navigate('/accounting')}
          tone="info"
        />
        <QuickActionRow
          icon={PieChart}
          label="Trial Balance & Reports"
          description="P&L, balance sheet & expense approvals"
          onClick={() => navigate('/accounting')}
          tone="warning"
        />
      </div>
    </div>
  );
};
