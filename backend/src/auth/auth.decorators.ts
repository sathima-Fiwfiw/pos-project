import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';

// Every route is admin-only unless it says otherwise, so a new endpoint is closed by default.
export const PUBLIC = 'auth:public';
export const ALLOWED = 'auth:allowed';
export const Public = () => SetMetadata(PUBLIC, true);
/** Lets these roles in besides an admin, who may do everything. */
export const Allow = (...roles: Exclude<Role, 'ADMIN'>[]) => SetMetadata(ALLOWED, roles);
export const AllowBranch = () => Allow('BRANCH');

export type Role = 'ADMIN' | 'BRANCH' | 'KITCHEN';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  role: Role;
  branchId: string | null;
}

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser => context.switchToHttp().getRequest().user,
);
