import { api } from "@/lib/api";
import type {
  ApiUser,
  AppLocale,
  LoginResponse,
} from "@/lib/api-contracts";

export const authApi = {
  login: (email: string, password: string) =>
    api.post<LoginResponse>("/auth/login", { email, password }),

  logout: () => api.post<null>("/auth/logout"),

  me: () => api.get<ApiUser>("/auth/me"),

  updateLocale: (locale: AppLocale) =>
    api.patch<ApiUser>("/auth/locale", { locale }),

  changePassword: (currentPassword: string, password: string) =>
    api.post<null>("/auth/password", {
      current_password: currentPassword,
      password,
      password_confirmation: password,
    }),
};
