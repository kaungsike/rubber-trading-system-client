"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { authStore } from "@/lib/auth-store";
import { authApi } from "@/lib/auth-api";
import { ApiError } from "@/lib/api";

type AuthContextValue = {
  isReady: boolean;
};

const AuthContext = createContext<AuthContextValue>({ isReady: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const { token } = authStore.getState();

      if (!token) {
        if (active) {
          setIsReady(true);
        }

        return;
      }

      try {
        const response = await authApi.me();

        if (active) {
          authStore.setSession(token, response.data);
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401 && active) {
          authStore.logout();
        }
      } finally {
        if (active) {
          setIsReady(true);
        }
      }
    }

    void restoreSession();

    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthContext.Provider value={{ isReady }}>{children}</AuthContext.Provider>
  );
}

export function useAuthReady() {
  return useContext(AuthContext);
}
