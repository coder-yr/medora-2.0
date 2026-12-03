export interface UserBranch {
  id: string;
  name: string;
  code: string;
  isMain?: boolean;
}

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
  role: string;
  group?: string;
  permissions?: string[];
  branches?: UserBranch[];
  branchId?: string;
  organizationId?: string;
  organizationRole?: string;
  organizationEdition?: string;
  organizationStatus?: string;
  organization?: AuthOrganizationSummary;
  isSuperAdmin?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken?: string;
  user: AuthUser;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}
