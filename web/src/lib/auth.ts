import { createContext, useContext } from 'react';

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  role: 'ADMIN' | 'BRANCH' | 'KITCHEN';
  branchId: string | null;
}

export const AuthContext = createContext<{ user: SessionUser; signOut: () => void } | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthGate');
  return auth;
}
