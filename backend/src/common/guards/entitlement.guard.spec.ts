import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EntitlementGuard } from './entitlement.guard';
import {
  EDITION_MODULES,
  getDefaultModulesForEdition,
  MODULE_KEYS,
  resolveEnabledModules,
} from '../constants/edition-modules';

describe('EDITION_MODULES & EntitlementGuard', () => {
  const createMockContext = (user?: any): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  it('includes follow_ups and medicines in CLINIC defaults while keeping hospital modules optional', () => {
    const clinicDefaults = getDefaultModulesForEdition('CLINIC');
    expect(clinicDefaults).toEqual([
      MODULE_KEYS.PATIENTS,
      MODULE_KEYS.APPOINTMENTS,
      MODULE_KEYS.CONSULTATIONS,
      MODULE_KEYS.PRESCRIPTIONS,
      MODULE_KEYS.BILLING,
      MODULE_KEYS.FOLLOW_UPS,
      MODULE_KEYS.MEDICINES,
    ]);
    expect(clinicDefaults).not.toContain(MODULE_KEYS.INPATIENT);
    expect(clinicDefaults).not.toContain(MODULE_KEYS.LABORATORY);
    expect(clinicDefaults).not.toContain(MODULE_KEYS.PHARMACY);
  });

  it('preserves explicit organization module overrides instead of overwriting with edition defaults', () => {
    const overridden = resolveEnabledModules('CLINIC', ['patients', 'appointments', 'laboratory']);
    expect(overridden).toEqual(['patients', 'appointments', 'laboratory']);
  });

  it('allows access when module is enabled in CLINIC defaults', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('follow_ups'),
    } as unknown as Reflector;
    const prisma = {
      organizationSettings: { findUnique: jest.fn().mockResolvedValue({ enabledModules: null }) },
      organization: { findUnique: jest.fn().mockResolvedValue({ edition: 'CLINIC' }) },
    } as any;

    const guard = new EntitlementGuard(reflector, prisma);
    const allowed = await guard.canActivate(
      createMockContext({ id: '10', organizationId: 2n, group: 'Doctor', isSuperAdmin: false }),
    );
    expect(allowed).toBe(true);
  });

  it('denies access when module is disabled for CLINIC organization', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('laboratory'),
    } as unknown as Reflector;
    const prisma = {
      organizationSettings: {
        findUnique: jest.fn().mockResolvedValue({ enabledModules: [...EDITION_MODULES.CLINIC] }),
      },
      organization: { findUnique: jest.fn().mockResolvedValue({ edition: 'CLINIC' }) },
    } as any;

    const guard = new EntitlementGuard(reflector, prisma);
    await expect(
      guard.canActivate(
        createMockContext({ id: '10', organizationId: 2n, group: 'Doctor', isSuperAdmin: false }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows access for HOSPITAL organization with default hospital modules', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('laboratory'),
    } as unknown as Reflector;
    const prisma = {
      organizationSettings: { findUnique: jest.fn().mockResolvedValue(null) },
      organization: { findUnique: jest.fn().mockResolvedValue({ edition: 'HOSPITAL' }) },
    } as any;

    const guard = new EntitlementGuard(reflector, prisma);
    const allowed = await guard.canActivate(
      createMockContext({ id: '11', organizationId: 1n, group: 'Laboratorist', isSuperAdmin: false }),
    );
    expect(allowed).toBe(true);
  });

  it('bypasses module checks for SuperAdmin and rejects missing auth user', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue('accounting'),
    } as unknown as Reflector;
    const prisma = {} as any;
    const guard = new EntitlementGuard(reflector, prisma);

    await expect(guard.canActivate(createMockContext(undefined))).rejects.toThrow(
      UnauthorizedException,
    );

    const superAllowed = await guard.canActivate(
      createMockContext({ id: '1', group: 'SuperAdmin', isSuperAdmin: true }),
    );
    expect(superAllowed).toBe(true);
  });
});
