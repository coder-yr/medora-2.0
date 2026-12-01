import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Pill,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  ArrowRight,
  FileText,
  Layers,
  Boxes,
  History,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { DashboardErrorState } from '../components/DashboardErrorState';
import { ProgressBar, SegmentedBar, QuickActionRow } from '../components/DashboardVisuals';
import type { DashboardMetrics, StockMovement } from '../../../types/pharmacy';
import type { Prescription } from '../../../types/prescription';
import type { Medicine } from '../../../types/medicine';

export const PharmacistDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId } = useAuth();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);

  const [prescriptionFilter, setPrescriptionFilter] = useState<'all' | 'pending' | 'dispensed'>('pending');
  const [rxSearch, setRxSearch] = useState<string>('');
  const [stockTab, setStockTab] = useState<'low' | 'near_expiry' | 'movements'>('low');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchPharmacyData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [metricsRes, rxRes, medRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/pharmacy/dashboard`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/prescriptions?limit=50`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/medicines?limit=50`, { headers }).then((r) => r.json()),
      ]);

      if (metricsRes.success && metricsRes.data) {
        setMetrics(metricsRes.data);
        if (metricsRes.data.recentMovements) {
          setRecentMovements(metricsRes.data.recentMovements);
        }
      }

      if (rxRes.success) {
        const list = Array.isArray(rxRes.data)
          ? rxRes.data
          : rxRes.data?.items || rxRes.data?.data || [];
        setPrescriptions(list);
      }

      if (medRes.success) {
        const medList = Array.isArray(medRes.data)
          ? medRes.data
          : medRes.data?.items || medRes.data?.data || [];
        setMedicines(medList);
      }
    } catch {
      setError('Unable to load pharmacy services. Please check network connectivity or permissions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl]);

  useEffect(() => {
    fetchPharmacyData();
  }, [fetchPharmacyData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchPharmacyData();
  };

  const pendingRxCount = useMemo(
    () => prescriptions.filter((r) => r.state?.toLowerCase() !== 'dispensed').length,
    [prescriptions],
  );
  const dispensedRxCount = useMemo(
    () => prescriptions.filter((r) => r.state?.toLowerCase() === 'dispensed').length,
    [prescriptions],
  );

  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter((rx) => {
      const isDispensed = rx.state?.toLowerCase() === 'dispensed';
      if (prescriptionFilter === 'pending' && isDispensed) return false;
      if (prescriptionFilter === 'dispensed' && !isDispensed) return false;

      if (rxSearch.trim()) {
        const q = rxSearch.toLowerCase();
        const pName = (rx.patient?.name || '').toLowerCase();
        const mrn = String(rx.patient?.patientId || rx.patientId || '').toLowerCase();
        const docName = (rx.doctor?.name || '').toLowerCase();
        const idStr = String(rx.id || '').toLowerCase();
        return pName.includes(q) || mrn.includes(q) || docName.includes(q) || idStr.includes(q);
      }

      return true;
    });
  }, [prescriptions, prescriptionFilter, rxSearch]);

  const lowStockMedicines = useMemo(
    () => medicines.filter((m) => Number(m.quantity || 0) <= 10),
    [medicines],
  );
  const outOfStockCount = useMemo(
    () => medicines.filter((m) => Number(m.quantity || 0) <= 0).length,
    [medicines],
  );

  const totalCatalogCount = metrics?.totalMedicines ?? medicines.length;
  const lowTotalCount = metrics?.lowStockCount ?? lowStockMedicines.length;
  const lowOnlyCount = Math.max(0, lowTotalCount - outOfStockCount);
  const healthyStockCount = Math.max(0, totalCatalogCount - lowOnlyCount - outOfStockCount);

  return (
    <div className="flex flex-col gap-5 pb-8">
      <DashboardHeader
        title="Pharmacy Dispensary & Formulary"
        subtitle="Verify doctor e-prescriptions, monitor FEFO batch expirations, and control inventory replenishment"
        userName={currentUser?.name || 'Pharmacist'}
        userRole="Pharmacist"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={Pill}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/medicines')}
              className="btn btn-secondary"
              style={{ fontSize: 13 }}
            >
              <Boxes size={15} />
              <span>Formulary Catalogue</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/pharmacy')}
              className="btn btn-primary"
              style={{ fontSize: 13 }}
            >
              <Pill size={15} />
              <span>Open Dispensing Terminal</span>
            </button>
          </div>
        }
      />

      {/* Critical FEFO Inventory Alerts */}
      {metrics && metrics.expiredBatchesCount > 0 && (
        <DashboardAlert
          type="danger"
          title={`Expired Medicine Quarantine: ${metrics.expiredBatchesCount} batch(es)`}
          message="Batches past expiration must be quarantined immediately to prevent dispensing."
          actionText="Inspect Quarantine Batches"
          onAction={() => navigate('/pharmacy')}
        />
      )}

      {metrics && metrics.expiringWithin30Days > 0 && (
        <DashboardAlert
          type="warning"
          title={`30-Day Near-Expiry Notice: ${metrics.expiringWithin30Days} batch(es)`}
          message="Prioritize First-Expiry-First-Out (FEFO) dispensing to prevent batch write-offs."
          actionText="Review Batch Monitor"
          onAction={() => setStockTab('near_expiry')}
        />
      )}

      {error && (
        <DashboardErrorState title="Pharmacy Service Error" message={error} onRetry={fetchPharmacyData} />
      )}

      {/* 3-Pillar Dispensary & Inventory Telemetry Band */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pillar 1: Dispensary Pulse */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Dispensary Fulfilment
              </div>
              <div className="flex items-baseline gap-2.5 mt-1.5">
                <span className="text-2xl font-extrabold text-teal-700 tabular-nums">
                  {loading ? '—' : pendingRxCount}
                </span>
                <span className="text-xs text-slate-500">pending e-Rx orders</span>
              </div>
            </div>
            <div className="text-right">
              <span className="badge badge-success tabular-nums">
                {metrics?.todayDispensationsCount ?? 0} dispensed today
              </span>
              <div className="text-xs font-bold text-slate-800 mt-1 tabular-nums">
                ₹{(metrics?.todayTakings ?? 0).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <ProgressBar
              value={dispensedRxCount}
              max={Math.max(1, pendingRxCount + dispensedRxCount)}
              label="Queue Clearance Rate"
              sublabel={`${dispensedRxCount} / ${pendingRxCount + dispensedRxCount}`}
              color="#0F766E"
              height={7}
            />
          </div>
        </div>

        {/* Pillar 2: Formulary Stock Health */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Formulary Stock Health
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                {loading ? '—' : totalCatalogCount}{' '}
                <span className="text-xs font-medium text-slate-500">active SKUs</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/medicines')}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              View Catalogue →
            </button>
          </div>

          <SegmentedBar
            height={9}
            segments={[
              { key: 'ok', label: 'Healthy', value: healthyStockCount, color: '#15803D' },
              { key: 'low', label: 'Low <=10', value: lowOnlyCount, color: '#D97706' },
              { key: 'out', label: 'Out (0)', value: outOfStockCount, color: '#DC2626' },
            ]}
          />
        </div>

        {/* Pillar 3: Batch Expiry & Valuation Radar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              FEFO Expiry Radar
            </span>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              Val: ₹{(metrics?.totalRetailValuation ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 my-1">
            <button
              type="button"
              onClick={() => setStockTab('near_expiry')}
              className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-left hover:border-amber-500 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-amber-800">
                <span>Near Expiry (30d)</span>
                <Clock size={13} />
              </div>
              <div className="text-xl font-extrabold text-amber-700 mt-1 tabular-nums">
                {loading ? '—' : metrics?.expiringWithin30Days ?? 0}
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('/pharmacy')}
              className="p-2.5 rounded-lg border border-red-200 bg-red-50/70 text-left hover:border-red-500 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-red-800">
                <span>Expired Batches</span>
                <ShieldAlert size={13} />
              </div>
              <div className="text-xl font-extrabold text-red-700 mt-1 tabular-nums">
                {loading ? '—' : metrics?.expiredBatchesCount ?? 0}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: 7 Col Prescription Queue / 5 Col Stock & Expiry Monitor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Dispensing Queue */}
        <div className="xl:col-span-7">
          <DashboardSection
            title="Prescription Dispensing Queue"
            subtitle="Validate prescribed items and dispense against FEFO stock batches"
            icon={FileText}
            badge={`${filteredPrescriptions.length} Rx`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={rxSearch}
                    onChange={(e) => setRxSearch(e.target.value)}
                    placeholder="Patient, MRN, prescriber..."
                    className="pl-7 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-700 w-44"
                  />
                </div>
                <div className="flex bg-slate-100 rounded-lg p-0.5">
                  {(['pending', 'dispensed', 'all'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPrescriptionFilter(tab)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${prescriptionFilter === tab
                          ? 'bg-white text-teal-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>
            }
            noPadding
          >
            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3, 4].map((r) => (
                  <div key={r} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : filteredPrescriptions.length === 0 ? (
              <DashboardEmptyState
                title={`No ${prescriptionFilter} prescriptions found`}
                description="E-prescriptions issued during clinical consultations will appear here ready for dispensing."
                icon={CheckCircle2}
                actionText="Refresh Prescriptions"
                onAction={handleManualRefresh}
              />
            ) : (
              <div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Rx #</th>
                        <th>Patient & MRN</th>
                        <th>Prescriber</th>
                        <th>Items</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPrescriptions.slice(0, 10).map((rx) => {
                        const isDispensed = rx.state?.toLowerCase() === 'dispensed';
                        return (
                          <tr key={rx.id}>
                            <td className="font-bold text-teal-700 tabular-nums">#{rx.id}</td>
                            <td>
                              <div className="font-semibold text-slate-900">
                                {rx.patient?.name || 'Walk-in Patient'}
                              </div>
                              <div className="text-[11px] text-slate-500 tabular-nums">
                                MRN #{rx.patient?.patientId || rx.patientId}
                              </div>
                            </td>
                            <td className="text-slate-700 font-medium">
                              Dr. {rx.doctor?.name || 'Attending Physician'}
                            </td>
                            <td>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold tabular-nums">
                                <Pill size={11} className="text-teal-700" />
                                {rx.items?.length || 0} drugs
                              </span>
                            </td>
                            <td>
                              <span className={`badge ${isDispensed ? 'badge-success' : 'badge-primary'}`}>
                                {isDispensed ? 'Dispensed' : 'Ready'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                onClick={() => navigate('/pharmacy')}
                                className="btn btn-primary btn-sm"
                              >
                                <span>Dispense</span>
                                <ArrowRight size={12} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredPrescriptions.length > 10 && (
                  <div className="p-3 text-center border-t border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => navigate('/pharmacy')}
                      className="btn btn-secondary btn-sm"
                    >
                      View all {filteredPrescriptions.length} prescriptions in Pharmacy Workspace
                    </button>
                  </div>
                )}
              </div>
            )}
          </DashboardSection>
        </div>

        {/* Right 5 Cols: 3-Tab Stock & Batch Radar + Workflows */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          <DashboardSection
            title="Inventory & Batch Monitor"
            subtitle="Depleted SKUs, FEFO expiry alerts, and recent stock ledger"
            icon={Package}
            noPadding
            action={
              <div className="flex bg-slate-100 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setStockTab('low')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${stockTab === 'low' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                    }`}
                >
                  Low ({lowStockMedicines.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockTab('near_expiry')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${stockTab === 'near_expiry' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600'
                    }`}
                >
                  Expiry ({(metrics?.expiringWithin30Days ?? 0) + (metrics?.expiredBatchesCount ?? 0)})
                </button>
                <button
                  type="button"
                  onClick={() => setStockTab('movements')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${stockTab === 'movements' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                    }`}
                >
                  Movements
                </button>
              </div>
            }
          >
            {stockTab === 'low' && (
              <div>
                {lowStockMedicines.length === 0 ? (
                  <div className="p-6 text-center text-slate-500">
                    <CheckCircle2 size={28} className="text-emerald-600 mx-auto mb-2" />
                    <div className="font-semibold text-sm text-slate-800">All medicine stocks healthy</div>
                    <div className="text-xs mt-0.5">No stock items currently under threshold.</div>
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Medicine</th>
                          <th style={{ textAlign: 'center' }}>Stock</th>
                          <th style={{ textAlign: 'right' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lowStockMedicines.slice(0, 8).map((med) => {
                          const qty = Number(med.quantity || 0);
                          const isOut = qty <= 0;
                          return (
                            <tr key={med.id}>
                              <td>
                                <div className="font-semibold text-slate-900">{med.name}</div>
                                {med.generic && (
                                  <div className="text-[11px] text-slate-500">{med.generic}</div>
                                )}
                              </td>
                              <td className="text-center font-bold tabular-nums">
                                <span className={isOut ? 'text-red-600' : 'text-amber-700'}>
                                  {qty} {med.box || 'units'}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <span className={`badge ${isOut ? 'badge-danger' : 'badge-warning'}`}>
                                  {isOut ? 'OUT' : 'LOW'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {stockTab === 'near_expiry' && (
              <div className="p-4 flex flex-col gap-3">
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-red-900 flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-red-600" />
                      <span>Expired Batches Requiring Quarantine</span>
                    </div>
                    <div className="text-[11.5px] text-red-700 mt-0.5">
                      Isolate immediately and log write-off adjustment.
                    </div>
                  </div>
                  <strong className="text-xl font-extrabold text-red-700 tabular-nums">
                    {metrics?.expiredBatchesCount ?? 0}
                  </strong>
                </div>

                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <Clock size={14} className="text-amber-600" />
                      <span>Expiring Within 30 Days (FEFO Priority)</span>
                    </div>
                    <div className="text-[11.5px] text-amber-800 mt-0.5">
                      Route earliest-expiring lots first during dispensing.
                    </div>
                  </div>
                  <strong className="text-xl font-extrabold text-amber-700 tabular-nums">
                    {metrics?.expiringWithin30Days ?? 0}
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/pharmacy')}
                  className="btn btn-primary w-full"
                  style={{ fontSize: 12.5 }}
                >
                  Open Batch & Quarantine Ledger
                </button>
              </div>
            )}

            {stockTab === 'movements' && (
              <div>
                {recentMovements.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No recent inventory transactions recorded.
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-200">
                    {recentMovements.slice(0, 8).map((mov) => {
                      const isOut =
                        mov.movementType.includes('OUT') || mov.movementType === 'DISPENSING';
                      return (
                        <div key={mov.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[13px] text-slate-900 truncate">
                              {mov.medicine?.name || 'Medication Item'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {mov.movementType.replace(/_/g, ' ')} • Batch: {mov.batch?.batchNumber || 'N/A'}
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div
                              className={`font-bold text-[13px] ${isOut ? 'text-red-600' : 'text-emerald-700'
                                }`}
                            >
                              {isOut ? '-' : '+'}
                              {mov.quantity}
                            </div>
                            <div className="text-[10.5px] text-slate-400">bal: {mov.balanceAfter}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </DashboardSection>

          <DashboardSection title="Pharmacy Counter Actions" icon={Pill}>
            <div className="flex flex-col gap-2">
              <QuickActionRow
                icon={Pill}
                label="Dispense E-Prescriptions"
                description="FEFO batch selection & billing counter"
                onClick={() => navigate('/pharmacy')}
                tone="teal"
              />
              <QuickActionRow
                icon={Boxes}
                label="Formulary Catalogue & Pricing"
                description="Manage drug master & unit MRP"
                onClick={() => navigate('/medicines')}
                tone="info"
              />
              <QuickActionRow
                icon={Layers}
                label="Receive Goods (GRN)"
                description="Record supplier stock intake"
                onClick={() => navigate('/pharmacy')}
                tone="success"
              />
              <QuickActionRow
                icon={History}
                label="Stock Adjustments & Audits"
                description="Batch write-offs & stock reconciliations"
                onClick={() => navigate('/pharmacy')}
                tone="warning"
              />
            </div>
          </DashboardSection>
        </div>
      </div>
    </div>
  );
};
