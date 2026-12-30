export interface StateResponse {
  exists: boolean;
  data: Record<string, any> | null;
}

export interface User {
  id: number;
  email: string;
  name: string;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json() as Promise<T>;
}

export const api = {
  health: () => req<{ status: string }>("/api/health"),
  getState: () => req<StateResponse>("/api/state"),
  putState: (data: Record<string, any>) =>
    req<{ ok: boolean; updated_at: string }>("/api/state", {
      method: "PUT",
      body: JSON.stringify({ data }),
    }),
  register: (email: string, password: string, name: string) =>
    req<{ ok: boolean; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    req<{ ok: boolean; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
};
