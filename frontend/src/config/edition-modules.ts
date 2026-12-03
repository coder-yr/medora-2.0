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
} as const;

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS];

export const DEFAULT_CLINIC_MODULES: readonly ModuleKey[] = [
  MODULE_KEYS.PATIENTS,
  MODULE_KEYS.APPOINTMENTS,
  MODULE_KEYS.CONSULTATIONS,
  MODULE_KEYS.PRESCRIPTIONS,
  MODULE_KEYS.BILLING,
  MODULE_KEYS.FOLLOW_UPS,
  MODULE_KEYS.MEDICINES,
];

export const DEFAULT_HOSPITAL_MODULES: readonly ModuleKey[] = [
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
];

export function resolveFallbackModules(edition?: string): string[] {
  const normalized = (edition || 'CLINIC').toUpperCase();
  if (normalized === 'HOSPITAL' || normalized === 'ENTERPRISE') {
    return [...DEFAULT_HOSPITAL_MODULES];
  }
  return [...DEFAULT_CLINIC_MODULES];
}
