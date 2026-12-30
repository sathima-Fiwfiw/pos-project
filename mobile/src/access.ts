import type { SessionUser } from "./session";
import type { BranchSession, RolePermission } from "./types/pos";

// One account per shop counter, so a branch sells, takes money and voids.
const PERMISSIONS: Record<SessionUser["role"], RolePermission[]> = {
  ADMIN: ["pos.order", "pos.checkout", "pos.void", "pos.reports"],
  BRANCH: ["pos.order", "pos.checkout", "pos.void"],
  // Sees the kitchen screen instead of the till.
  KITCHEN: [],
};

export function toBranchSession(user: SessionUser): BranchSession {
  return {
    ownerId: "shop",
    branchId: user.branchId ?? "",
    user: {
      id: user.id,
      name: user.name,
      role: { id: user.role, name: user.role, permissions: PERMISSIONS[user.role] ?? [] },
    },
  };
}

export function allowed(session: BranchSession, permission: RolePermission) {
  return session.user.role.permissions.includes(permission);
}

// shortcut: bills and history belong to this tablet, not to the account signed in, so
// signing in or out never hides them; key by branch if one tablet serves several branches.
export const salesKey = "pos.sales.v1";
