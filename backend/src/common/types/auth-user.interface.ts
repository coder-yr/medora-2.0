export type HospitalRole =
  | 'SuperAdmin'
  | 'Admin'
  | 'OrganizationAdmin'
  | 'ClinicAdmin'
  | 'Doctor'
  | 'Nurse'
  | 'Accountant'
  | 'Receptionist'
  | 'Assistant'
  | 'Pharmacist'
  | 'Laboratorist'
  | 'Radiologist'
  | 'Cashier'
  | 'HR'
  | 'Unconfigured';

export const VALID_HOSPITAL_ROLES: HospitalRole[] = [
  'SuperAdmin',
  'Admin',
  'OrganizationAdmin',
  'ClinicAdmin',
  'Doctor',
  'Nurse',
  'Accountant',
  'Receptionist',
  'Assistant',
  'Pharmacist',
  'Laboratorist',
  'Radiologist',
  'Cashier',
  'HR',
];

export interface AuthOrganizationSummary {
  id: string;
  name: string;
  edition: string;
  enabledModules: string[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  group: HospitalRole;
  permissions: string[];
  branchId?: bigint | null;
  staffId?: bigint | null;
  organizationId?: bigint | null;
  organizationRole?: string | null;
  organizationEdition?: string | null;
  organizationStatus?: string | null;
  organization?: AuthOrganizationSummary | null;
  isSuperAdmin?: boolean;
}

export interface JwtPayload {
  sub: string;
  email: string;
  name?: string;
  group: HospitalRole;
  permissions: string[];
  branchId?: string | null;
  staffId?: string | null;
  organizationId?: string | null;
  organizationRole?: string | null;
  organizationEdition?: string | null;
  isSuperAdmin?: boolean;
  iat?: number;
  exp?: number;
}
