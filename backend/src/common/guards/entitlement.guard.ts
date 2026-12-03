import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_ENTITLEMENT_KEY } from '../decorators/entitlement.decorator';
import { resolveEnabledModules } from '../constants/edition-modules';
import { AuthUser } from '../types/auth-user.interface';
import { PrismaService } from '../../modules/prisma/prisma.service';

@Injectable()
export class EntitlementGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredModule = this.reflector.getAllAndOverride<string>(
      REQUIRE_ENTITLEMENT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredModule) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('User authentication context is required.');
    }

    // Platform Super Admin bypass for system maintenance
    if (user.isSuperAdmin && user.group === 'SuperAdmin') {
      return true;
    }

    if (!user.organizationId) {
      return true; // Single-tenant standalone default
    }

    const orgId = BigInt(user.organizationId);

    const [orgSettings, org] = await Promise.all([
      this.prisma.organizationSettings.findUnique({
        where: { organizationId: orgId },
      }),
      this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { edition: true },
      }),
    ]);

    const enabledModules = resolveEnabledModules(org?.edition, orgSettings?.enabledModules);

    if (!enabledModules.includes(requiredModule)) {
      throw new ForbiddenException(
        `Feature Entitlement Restricted: Module "${requiredModule}" is not enabled for your organization's subscription edition.`,
      );
    }

    return true;
  }
}
