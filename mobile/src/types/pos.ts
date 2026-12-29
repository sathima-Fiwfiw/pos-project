export type RolePermission = 
  | "pos.order"
  | "pos.checkout"
  | "pos.reports"
  | "pos.void";
export type BranchSession = {
  ownerId: string;
  branchId: string;
  user: {
    id: string;
    name: string;
    role: { id: string; name: string; permissions: RolePermission[] };
  };
};
export type { Line as CartItem, Order as OrderSummary } from "../model";
