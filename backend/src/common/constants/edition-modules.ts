/**
 * Canonical module entitlement keys and edition defaults for Medora 2.0.
 * Single authoritative source used by EntitlementGuard, PlatformService, and AuthService.
 */
export const MODULE_KEYS = {
  PATIENTS: 'patients',
  APPOINTMENTS: 'appointments',
  CONSULTATIONS: 'consultations',
  PRESCRIPTIONS: 'prescriptions',
  BILLING: 'billing',
  FOLLOW_UPS: 'follow_ups',
  MEDICINES: 'medicines',
  PHARMACY: 'pharmacy',
  LABORATORY: 'laboratory',
  RADIOLOGY: 'radiology',
  INPATIENT: 'inpatient',
  CASHIER: 'cashier',
  STAFF: 'staff',
  DEPARTMENTS: 'departments',
  ACCOUNTING: 'accounting',
  ANALYTICS: 'analytics',
  TELEMEDICINE: 'telemedicine',
  MULTI_BRANCH: 'multi_branch',
} as const;

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS];

export type SupportedEdition = 'CLINIC' | 'PROFESSIONAL' | 'HOSPITAL' | 'ENTERPRISE';

export const EDITION_MODULES: Record<SupportedEdition, readonly ModuleKey[]> = {
  CLINIC: [
    MODULE_KEYS.PATIENTS,
    MODULE_KEYS.APPOINTMENTS,
    MODULE_KEYS.CONSULTATIONS,
    MODULE_KEYS.PRESCRIPTIONS,
    MODULE_KEYS.BILLING,
    MODULE_KEYS.FOLLOW_UPS,
    MODULE_KEYS.MEDICINES,
  ],
  PROFESSIONAL: [
    MODULE_KEYS.PATIENTS,
    MODULE_KEYS.APPOINTMENTS,
    MODULE_KEYS.CONSULTATIONS,
    MODULE_KEYS.PRESCRIPTIONS,
    MODULE_KEYS.BILLING,
    MODULE_KEYS.FOLLOW_UPS,
    MODULE_KEYS.MEDICINES,
    MODULE_KEYS.PHARMACY,
    MODULE_KEYS.ANALYTICS,
  ],
  HOSPITAL: [
    MODULE_KEYS.PATIENTS,
    MODULE_KEYS.APPOINTMENTS,
    MODULE_KEYS.CONSULTATIONS,
    MODULE_KEYS.PRESCRIPTIONS,
    MODULE_KEYS.BILLING,
    MODULE_KEYS.FOLLOW_UPS,
    MODULE_KEYS.MEDICINES,
    MODULE_KEYS.INPATIENT,
    MODULE_KEYS.LABORATORY,
    MODULE_KEYS.RADIOLOGY,
    MODULE_KEYS.PHARMACY,
    MODULE_KEYS.CASHIER,
    MODULE_KEYS.STAFF,
    MODULE_KEYS.DEPARTMENTS,
    MODULE_KEYS.ACCOUNTING,
    MODULE_KEYS.ANALYTICS,
  ],
  ENTERPRISE: [
    MODULE_KEYS.PATIENTS,
    MODULE_KEYS.APPOINTMENTS,
    MODULE_KEYS.CONSULTATIONS,
    MODULE_KEYS.PRESCRIPTIONS,
    MODULE_KEYS.BILLING,
    MODULE_KEYS.FOLLOW_UPS,
    MODULE_KEYS.MEDICINES,
    MODULE_KEYS.INPATIENT,
    MODULE_KEYS.LABORATORY,
    MODULE_KEYS.RADIOLOGY,
    MODULE_KEYS.PHARMACY,
    MODULE_KEYS.CASHIER,
    MODULE_KEYS.STAFF,
    MODULE_KEYS.DEPARTMENTS,
    MODULE_KEYS.ACCOUNTING,
    MODULE_KEYS.ANALYTICS,
    MODULE_KEYS.TELEMEDICINE,
    MODULE_KEYS.MULTI_BRANCH,
  ],
};

/**
 * Returns a fresh mutable array of default modules for a given organization edition.
 */
export function getDefaultModulesForEdition(edition?: string | null): string[] {
  if (edition && edition in EDITION_MODULES) {
    return [...EDITION_MODULES[edition as SupportedEdition]];
  }
  return [...EDITION_MODULES.HOSPITAL];
}

/**
 * Resolves effective enabled modules for an organization, preserving explicit overrides
 * and falling back to edition defaults when settings or enabledModules are unset.
 */
export function resolveEnabledModules(
  edition?: string | null,
  explicitModules?: unknown,
): string[] {
  if (Array.isArray(explicitModules)) {
    return explicitModules.filter((m): m is string => typeof m === 'string');
  }
  return getDefaultModulesForEdition(edition);
}
