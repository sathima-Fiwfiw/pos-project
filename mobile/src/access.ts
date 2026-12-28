import type { BranchSession, RolePermission } from "./types/pos";

// The API determines the current branch and role from the signed-in session.
const endpoint = process.env.EXPO_PUBLIC_POS_SESSION_URL;
export const demo = !endpoint;
export async function readSession(): Promise<BranchSession> {
  if (!endpoint) throw new Error("Session endpoint missing");
  const response = await fetch(endpoint, {
    credentials: "include",
    headers: { Accept: "application/json", "Cache-Control": "no-cache" },
  });
  if (!response.ok) throw new Error("Session denied");
  const data: BranchSession = await response.json();
  if (
    !data.ownerId ||
    !data.branchId ||
    !data.user?.id ||
    !data.user.role?.id ||
    !Array.isArray(data.user.role.permissions)
  )
    throw new Error("Invalid session");
  return data;
}
export function allowed(
  session: BranchSession | null,
  permission: RolePermission,
) {
  return demo || !!session?.user.role.permissions.includes(permission);
}
export function salesKey(session: BranchSession | null) {
  return session
    ? "pos.sales.v1." + JSON.stringify([session.ownerId, session.branchId])
    : "pos.sales.v1";
}
