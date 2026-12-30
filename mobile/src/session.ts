import AsyncStorage from "@react-native-async-storage/async-storage";

// The signed-in account. Kept on the tablet so it can keep selling offline and
// after a restart, until someone signs out or the server stops accepting it.
export type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "BRANCH" | "KITCHEN";
  branchId: string | null;
};
export type StoredSession = { token: string; user: SessionUser };

const KEY = "pos.session.v1";
let current: StoredSession | null = null;
const listeners = new Set<(session: StoredSession | null) => void>();

async function set(next: StoredSession | null) {
  current = next;
  listeners.forEach((listener) => listener(next));
  if (next) await AsyncStorage.setItem(KEY, JSON.stringify(next));
  else await AsyncStorage.removeItem(KEY);
}

export function onSessionChange(listener: (session: StoredSession | null) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export async function loadSession(): Promise<StoredSession | null> {
  const raw = await AsyncStorage.getItem(KEY);
  try {
    current = raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    current = null;
  }
  return current;
}

/** fetch with the session attached; a 401 means the session is over. */
export async function authFetch(url: string, init: RequestInit = {}) {
  const used = current?.token;
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers as Record<string, string> | undefined),
      ...(used ? { Authorization: "Bearer " + used } : {}),
    },
  });
  // Only if nobody has signed in again while this request was on its way.
  if (response.status === 401 && used && current?.token === used) await set(null);
  return response;
}

export async function signIn(api: string, username: string, password: string) {
  let response: Response;
  try {
    response = await fetch(api + "/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, client: "pos" }),
    });
  } catch {
    throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.message === "string" ? body.message : "เข้าสู่ระบบไม่สำเร็จ");
  }
  await set((await response.json()) as StoredSession);
}

export async function signOut(api: string) {
  const token = current?.token;
  await set(null);
  // Signed out on this tablet even if the server cannot be reached.
  if (token)
    void fetch(api + "/auth/logout", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    }).catch(() => undefined);
}
