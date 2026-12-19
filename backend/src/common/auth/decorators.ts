import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Actor, Role } from './actor.js';

export const IS_PUBLIC = 'access:public';
export const ROLES = 'access:roles';
export const ALLOW_INACTIVE_VENDOR = 'access:inactive-vendor';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
/** For a vendor's own profile pages, which must open while the admin has not approved them yet. */
export const AllowInactiveVendor = () => SetMetadata(ALLOW_INACTIVE_VENDOR, true);

export const CurrentActor = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => {
  const actor = ctx.switchToHttp().getRequest<{ actor?: Actor }>().actor;
  if (!actor) throw new Error('CurrentActor used on a route without a signed-in caller');
  return actor;
});
