import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';

// Every route is admin-only unless it says otherwise, so a new endpoint is closed by default.
export const PUBLIC = 'auth:public';
export const BRANCH = 'auth:branch';
export const Public = () => SetMetadata(PUBLIC, true);
export const AllowBranch = () => SetMetadata(BRANCH, true);

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  role: 'ADMIN' | 'BRANCH';
  branchId: string | null;
}

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser => context.switchToHttp().getRequest().user,
);
