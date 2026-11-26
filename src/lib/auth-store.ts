"use client";

import { useSyncExternalStore } from "react";

export type Role = "owner" | "accountant";

export type AuthUser = {
  id?: number | string;
  name: string;
  email: string;
  role: Role;
  locale?: "en" | "my";
};

export type AuthState = {
  token: string | null;
  user: AuthUser | null;
  role: Role;
};

const STORAGE_KEY = "rts.auth";

const initialState: AuthState = {
  token: null,
  user: null,
  role: "owner",
};

function isRole(value: unknown): value is Role {
  return value === "owner" || value === "accountant";
}

function loadState(): AuthState {
  if (typeof window === "undefined") {
    return initialState;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return initialState;
    }

    const parsed = JSON.parse(raw) as Partial<AuthState>;
    const user = parsed.user;

    return {
      token: typeof parsed.token === "string" ? parsed.token : null,
      user:
        user &&
        typeof user.name === "string" &&
        typeof user.email === "string" &&
        isRole(user.role)
          ? user
          : null,
      role: isRole(parsed.role) ? parsed.role : "owner",
    };
  } catch {
    return initialState;
  }
}

let state: AuthState = loadState();

const listeners = new Set<() => void>();

function persist() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function emit() {
  listeners.forEach((listener) => listener());
}

function setState(next: AuthState) {
  state = next;
  persist();
  emit();
}

export const authStore = {
  getState: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
  setSession: (token: string, user: AuthUser) => {
    setState({ token, user, role: user.role });
  },
  setUser: (user: AuthUser) => {
    setState({ ...state, user, role: user.role });
  },
  setRole: (role: Role) => {
    setState({
      ...state,
      role,
      user: state.user ? { ...state.user, role } : null,
    });
  },
  logout: () => {
    setState({ ...initialState });
  },
};

export function useAuth() {
  const snapshot = useSyncExternalStore(
    authStore.subscribe,
    authStore.getState,
    () => initialState,
  );

  return {
    ...snapshot,
    isAuthenticated: Boolean(snapshot.token),
    setSession: authStore.setSession,
    setRole: authStore.setRole,
    logout: authStore.logout,
  };
}

export function useRole() {
  return useAuth().role;
}

export function useIsAuthenticated() {
  return useAuth().isAuthenticated;
}
