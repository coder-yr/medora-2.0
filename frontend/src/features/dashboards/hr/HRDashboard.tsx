import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Briefcase,
  Building2,
  Search,
  ShieldAlert,
  History,
  Tag,
  Mail,
  Phone,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { DashboardHeader } from '../components/DashboardHeader';
import { DashboardSection } from '../components/DashboardSection';
import { DashboardAlert } from '../components/DashboardAlert';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { ProgressBar, SegmentedBar, QuickActionRow } from '../components/DashboardVisuals';
import type { StaffProfile, StaffDashboardMetrics, StaffEmploymentHistory } from '../../../types/staff';

export const HRDashboard: React.FC = () => {
  const { token, apiBaseUrl, currentUser, userBranches, activeBranchId, userPermissions, userRole } = useAuth();
  const navigate = useNavigate();

  const hasPermission = useCallback(
    (perm: string) => userRole === 'Super Admin' || userPermissions.includes(perm),
    [userRole, userPermissions],
  );

  const [metrics, setMetrics] = useState<StaffDashboardMetrics | null>(null);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [recentHistory, setRecentHistory] = useState<StaffEmploymentHistory[]>([]);

  const [statusFilter, setStatusFilter] = useState<'all' | 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBranch = userBranches.find((b) => String(b.id) === String(activeBranchId)) || {
    name: 'Main Campus',
    code: 'MAIN',
  };

  const fetchHRData = useCallback(async () => {
    if (!token) return;
    setError(null);

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [metricsRes, staffRes] = await Promise.all([
        fetch(`${apiBaseUrl}/api/v1/staff/dashboard/metrics`, { headers }).then((r) => r.json()),
        fetch(`${apiBaseUrl}/api/v1/staff?limit=50`, { headers }).then((r) => r.json()),
      ]);

      if (metricsRes.success && metricsRes.data) {
        setMetrics(metricsRes.data);
        if (metricsRes.data.recentHistory || metricsRes.data.recentChanges) {
          setRecentHistory(metricsRes.data.recentHistory || metricsRes.data.recentChanges || []);
        }
      }

      if (staffRes.success) {
        const list = Array.isArray(staffRes.data)
          ? staffRes.data
          : staffRes.data?.items || staffRes.data?.data || [];
        setStaffList(list);
      }
    } catch {
      setError('Unable to load Human Resources & Staff Management services. Please verify network connectivity.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, apiBaseUrl]);

  useEffect(() => {
    fetchHRData();
  }, [fetchHRData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchHRData();
  };

  const overview = metrics?.overview as any;
  const totalEmployees = overview?.totalEmployees ?? overview?.totalStaff ?? staffList.length;
  const activeEmployees = overview?.activeEmployees ?? overview?.activeStaff ?? 0;
  const onLeaveEmployees = overview?.onLeaveEmployees ?? overview?.onLeaveStaff ?? 0;
  const inactiveEmployees =
    (overview?.inactiveEmployees ?? overview?.inactiveStaff ?? 0) +
    (overview?.suspendedEmployees ?? overview?.suspendedStaff ?? 0) +
    (overview?.terminatedEmployees ?? overview?.terminatedStaff ?? 0);
  const unlinkedAccounts = overview?.unlinkedAccounts ?? 0;

  const departments = metrics?.staffByDepartment || [];
  const maxDeptCount = useMemo(
    () => Math.max(1, ...departments.map((d) => d.count || 0)),
    [departments],
  );

  const filteredStaff = useMemo(() => {
    return staffList.filter((staff) => {
      const status = (staff.employmentStatus || '').toUpperCase();
      if (statusFilter !== 'all' && status !== statusFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (staff.displayName || `${staff.firstName} ${staff.lastName}`).toLowerCase();
        const empNum = (staff.employeeNumber || '').toLowerCase();
        const email = (staff.email || '').toLowerCase();
        const phone = (staff.phone || '').toLowerCase();
        const dept = (staff.department?.name || '').toLowerCase();
        const desig = (staff.designation?.title || '').toLowerCase();
        return (
          name.includes(q) ||
          empNum.includes(q) ||
          email.includes(q) ||
          phone.includes(q) ||
          dept.includes(q) ||
          desig.includes(q)
        );
      }

      return true;
    });
  }, [staffList, statusFilter, searchQuery]);

  return (
    <div className="flex flex-col gap-5 pb-10">
      <DashboardHeader
        title="People Operations & Workforce Hub"
        subtitle="Workforce composition, departmental capacity distribution, employee roster, and audit log"
        userName={currentUser?.name}
        userRole="HR Administrator"
        branchName={activeBranch.name}
        branchCode={activeBranch.code}
        icon={Briefcase}
        onRefresh={handleManualRefresh}
        isRefreshing={refreshing}
        actions={
          <button
            type="button"
            onClick={() => navigate('/staff')}
            className="btn btn-primary"
            style={{ fontSize: 13 }}
          >
            <Users size={15} />
            <span>Open Staff Directory</span>
          </button>
        }
      />

      {error && (
        <DashboardAlert
          type="danger"
          title="Personnel Administration Notice"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Top Split: Workforce Composition (5 Cols) & Department Distribution Chart (7 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Workforce Headcount
              </span>
              <button
                type="button"
                onClick={() => navigate('/departments')}
                className="text-xs font-semibold text-teal-700 hover:underline tabular-nums"
              >
                {departments.length} Departments →
              </button>
            </div>
            <div className="flex items-baseline gap-2.5 mt-2">
              <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
                {loading ? '—' : totalEmployees}
              </span>
              <span className="text-xs text-slate-500">registered hospital employees</span>
            </div>

            <div className="mt-4">
              <SegmentedBar
                height={10}
                segments={[
                  { key: 'act', label: 'Active', value: activeEmployees, color: '#15803D' },
                  { key: 'lve', label: 'On Leave', value: onLeaveEmployees, color: '#D97706' },
                  { key: 'ina', label: 'Inactive', value: inactiveEmployees, color: '#DC2626' },
                ]}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/staff')}
            className={`mt-4 w-full px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs transition-colors ${
              unlinkedAccounts > 0
                ? 'bg-amber-50 border-amber-200 text-amber-900 hover:border-amber-500'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-teal-700'
            }`}
          >
            <span className="flex items-center gap-2 font-semibold">
              <ShieldAlert size={15} className={unlinkedAccounts > 0 ? 'text-amber-600' : 'text-slate-500'} />
              <span>Unlinked User Accounts (Pending Login Binding)</span>
            </span>
            <strong className="text-sm font-extrabold tabular-nums">{unlinkedAccounts}</strong>
          </button>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Department Staffing Distribution
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Relative workforce allocation across clinical &amp; support units
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/departments')}
              className="btn btn-secondary btn-sm"
            >
              Manage Units
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((r) => (
                <div key={r} className="h-7 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : departments.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No departmental staffing distribution data recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {departments.slice(0, 8).map((dept) => (
                <ProgressBar
                  key={dept.departmentId}
                  value={dept.count}
                  max={maxDeptCount}
                  label={dept.departmentName}
                  sublabel={`${dept.count} staff`}
                  color="#0F766E"
                  height={7}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Split: 8 Col Personnel Directory / 4 Col Employment Audit Feed & Shortcuts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8">
          <DashboardSection
            title="Personnel Roster"
            subtitle="Search employees, roles, and active employment standing"
            icon={Users}
            badge={`${filteredStaff.length} profiles`}
            noPadding
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-slate-100 rounded-lg p-0.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'ACTIVE', label: 'Active' },
                      { id: 'ON_LEAVE', label: 'On Leave' },
                      { id: 'INACTIVE', label: 'Inactive' },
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
                    placeholder="Search staff, designation, ID..."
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
            ) : filteredStaff.length === 0 ? (
              <DashboardEmptyState
                title="No staff profiles found"
                description={
                  searchQuery
                    ? `No staff members match "${searchQuery}".`
                    : 'No staff profiles match the selected status filter.'
                }
                icon={Users}
                actionText="Open Staff Management"
                onAction={() => navigate('/staff')}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Employee ID</th>
                      <th>Staff Name &amp; Contact</th>
                      <th>Department</th>
                      <th>Designation</th>
                      <th>Type</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStaff.map((staff) => {
                      const status = (staff.employmentStatus || '').toUpperCase();
                      const isActive = status === 'ACTIVE';
                      const isOnLeave = status === 'ON_LEAVE';
                      const displayName =
                        staff.displayName || `${staff.firstName} ${staff.lastName}`;

                      return (
                        <tr key={staff.id}>
                          <td className="tabular-nums">
                            <div className="font-bold text-slate-900">
                              {staff.employeeNumber || `EMP-${staff.id}`}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Joined{' '}
                              {staff.joiningDate
                                ? new Date(staff.joiningDate).toLocaleDateString()
                                : 'N/A'}
                            </div>
                          </td>

                          <td>
                            <div className="font-semibold text-slate-900">{displayName}</div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap gap-2 mt-0.5">
                              {staff.email && (
                                <span className="inline-flex items-center gap-1">
                                  <Mail size={10} /> {staff.email}
                                </span>
                              )}
                              {staff.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone size={10} /> {staff.phone}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="font-medium text-slate-800">
                            {staff.department?.name || 'Unassigned'}
                          </td>

                          <td>
                            <span className="badge badge-neutral">
                              {staff.designation?.title || 'General Staff'}
                            </span>
                          </td>

                          <td className="text-xs text-slate-600">
                            {staff.employmentType || 'FULL_TIME'}
                          </td>

                          <td>
                            <span
                              className={`badge ${
                                isActive
                                  ? 'badge-success'
                                  : isOnLeave
                                    ? 'badge-warning'
                                    : 'badge-danger'
                              }`}
                            >
                              {status}
                            </span>
                          </td>

                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              onClick={() => navigate('/staff')}
                              className="btn btn-secondary btn-sm"
                            >
                              {hasPermission('staff_update') ? 'Manage' : 'View'}
                            </button>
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

        {/* Right 4 Cols: Personnel Audit Timeline + HR Operations */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <DashboardSection
            title="Personnel Audit Log"
            subtitle="Recent onboarding, role & status changes"
            icon={History}
            badge={recentHistory.length}
          >
            {recentHistory.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-500">
                No recent employment history events logged.
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-h-72 overflow-y-auto pr-1">
                {recentHistory.map((item) => (
                  <div
                    key={item.id}
                    className="pl-3 border-l-2 border-teal-700 py-0.5 text-xs"
                  >
                    <div className="font-bold text-slate-900">
                      {item.eventType || 'STATUS_UPDATE'}
                      {item.staffProfileId ? ` · Employee #${item.staffProfileId}` : ''}
                    </div>
                    {item.previousValue && item.newValue && (
                      <div className="text-slate-600 mt-0.5">
                        {item.previousValue} → <strong>{item.newValue}</strong>
                      </div>
                    )}
                    {item.comments && <div className="text-slate-500 mt-0.5">{item.comments}</div>}
                    <div className="text-[10.5px] text-slate-400 mt-0.5 tabular-nums">
                      {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </DashboardSection>

          <DashboardSection title="Human Resources Navigation" icon={Briefcase}>
            <div className="flex flex-col gap-2">
              <QuickActionRow
                icon={Users}
                label="Staff Profile Management"
                description="Onboard staff & bind system login credentials"
                onClick={() => navigate('/staff')}
                tone="teal"
              />
              <QuickActionRow
                icon={Building2}
                label="Department Roster"
                description="Review divisions & department heads"
                onClick={() => navigate('/departments')}
                tone="info"
              />
              <QuickActionRow
                icon={Tag}
                label="Hospital Policies & Settings"
                description="Shifts, branding & branch administration"
                onClick={() => navigate('/settings')}
                tone="success"
              />
            </div>
          </DashboardSection>
        </div>
      </div>
    </div>
  );
};
