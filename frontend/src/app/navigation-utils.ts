import {
  type NavigationItem,
  type NavigationCategory,
  type RoleNavigationItem,
  type RoleNavigationSection,
  type RoleQuickAction,
  type RoleDepartmentMeta,
  ROLE_NAVIGATION_CONFIG,
  ROLE_QUICK_ACTIONS,
  ROLE_DEPARTMENT_META,
} from './NavigationConfig';

export interface NavigationResolutionOptions {
  organizationEdition?: string;
  enabledModules?: string[];
  organizationName?: string;
}

/**
 * Checks if a user has sufficient permissions AND module entitlement for a navigation item.
 * Super Admin has full global access to all navigation items.
 * All other roles require all permissions in `requiredPermissions` OR any permission in `requiredAnyPermissions`,
 * plus the backing organization module when `enabledModules` is provided.
 */
export function canAccessItem(
  item: NavigationItem | RoleNavigationItem | RoleQuickAction,
  userPermissions: string[] = [],
  userRole = '',
  options?: NavigationResolutionOptions,
): boolean {
  if (userRole === 'Super Admin') return true;

  // Unconfigured or empty roles have no access to protected navigation items
  if (!userRole || userRole === 'Unconfigured') return false;

  const isClinic = (options?.organizationEdition || '').toUpperCase() === 'CLINIC';
  if (isClinic && 'clinicHidden' in item && item.clinicHidden) {
    return false;
  }

  if (
    'requiredModule' in item &&
    item.requiredModule &&
    Array.isArray(options?.enabledModules)
  ) {
    if (!options.enabledModules.includes(item.requiredModule)) {
      return false;
    }
  }

  const permissionsSet = new Set(userPermissions.map((p) => p.toLowerCase()));

  if ('requiredPermission' in item && item.requiredPermission) {
    return permissionsSet.has(item.requiredPermission.toLowerCase());
  }

  if ('requiredPermissions' in item && item.requiredPermissions && item.requiredPermissions.length > 0) {
    const hasAll = item.requiredPermissions.every((p) =>
      permissionsSet.has(p.toLowerCase()),
    );
    if (!hasAll) return false;
  }

  if ('requiredAnyPermissions' in item && item.requiredAnyPermissions && item.requiredAnyPermissions.length > 0) {
    const hasAny = item.requiredAnyPermissions.some((p) =>
      permissionsSet.has(p.toLowerCase()),
    );
    if (!hasAny) return false;
  }

  return true;
}

/**
 * Filter list of navigation items based on user role, permissions, and enabled modules.
 */
export function filterNavItems(
  items: NavigationItem[],
  userPermissions: string[] = [],
  userRole = '',
  options?: NavigationResolutionOptions,
): NavigationItem[] {
  const isClinic = (options?.organizationEdition || '').toUpperCase() === 'CLINIC';
  return items
    .filter((item) => canAccessItem(item, userPermissions, userRole, options))
    .map((item) => ({
      ...item,
      label: isClinic && item.clinicLabel ? item.clinicLabel : item.label,
    }));
}

/**
 * Group filtered navigation items by category preserving defined category order.
 */
export function groupNavItemsByCategory(
  items: NavigationItem[],
): Record<NavigationCategory, NavigationItem[]> {
  const grouped: Record<NavigationCategory, NavigationItem[]> = {
    'Clinical Operations': [],
    'Diagnostics & Pharmacy': [],
    'Inpatient & Billing': [],
    'Hospital Administration': [],
  };

  for (const item of items) {
    if (grouped[item.category]) {
      grouped[item.category].push(item);
    }
  }

  return grouped;
}

/**
 * Resolves the role-specific navigation sections and items tailored to the user's role and edition.
 * Filters out items for which the user lacks backend-issued permissions or organization module entitlement.
 */
export function getRoleNavigation(
  userRole: string,
  userPermissions: string[] = [],
  options?: NavigationResolutionOptions,
): RoleNavigationSection[] {
  const isClinic = (options?.organizationEdition || '').toUpperCase() === 'CLINIC';
  const sections = ROLE_NAVIGATION_CONFIG[userRole] || ROLE_NAVIGATION_CONFIG['Hospital Admin'] || [];

  return sections
    .map((section) => ({
      title: isClinic && section.clinicTitle ? section.clinicTitle : section.title,
      items: section.items
        .filter((item) => canAccessItem(item, userPermissions, userRole, options))
        .map((item) => ({
          ...item,
          label: isClinic && item.clinicLabel ? item.clinicLabel : item.label,
        })),
    }))
    .filter((section) => section.items.length > 0);
}

/**
 * Resolves role-specific Quick Actions ("+ Add New" dropdown menu).
 */
export function getRoleQuickActions(
  userRole: string,
  userPermissions: string[] = [],
  options?: NavigationResolutionOptions,
): RoleQuickAction[] {
  const isClinic = (options?.organizationEdition || '').toUpperCase() === 'CLINIC';
  const actions = ROLE_QUICK_ACTIONS[userRole] || ROLE_QUICK_ACTIONS['Hospital Admin'] || [];
  if (userRole === 'Super Admin') return actions;

  return actions
    .filter((action) => canAccessItem(action, userPermissions, userRole, options))
    .map((action) => ({
      ...action,
      label: isClinic && action.clinicLabel ? action.clinicLabel : action.label,
    }));
}

/**
 * Retrieves department title badge and subtitle description for the active persona and edition.
 */
export function getRoleDepartmentMeta(
  userRole: string,
  organizationEdition?: string,
  organizationName?: string,
): RoleDepartmentMeta {
  const base = ROLE_DEPARTMENT_META[userRole] || {
    badge: 'HEALTHCARE CORE',
    subtext: 'Hospital Clinical System',
  };
  if ((organizationEdition || '').toUpperCase() === 'CLINIC' && userRole !== 'Super Admin') {
    return {
      badge: 'MEDORA CLINIC',
      subtext: organizationName || base.subtext,
    };
  }
  return base;
}

/**
 * Resolves the primary landing route for each hospital persona.
 * In Medora 2.0, all authenticated personas land on `/dashboard`,
 * which renders their dedicated, role-specific operational dashboard.
 */
export function getDefaultRouteForRole(role?: string): string {
  if (!role || role === 'Unconfigured') {
    return '/dashboard';
  }
  return '/dashboard';
}
