import axios from "axios";
import type { AxiosError, InternalAxiosRequestConfig } from "axios";
import router from "../router";
import { useAuthStore } from "../stores/auth.store";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000/api",
  timeout: 10000,
});

// Ajoute l'access token à chaque requête
api.interceptors.request.use((config) => {
  const token = useAuthStore().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

async function logout() {
  useAuthStore().clear();
  await router.push({ name: "login" });
}

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: { code?: string } }>) => {
    const original = error.config as RetriableConfig | undefined;
    const code = error.response?.data?.error?.code;
    const auth = useAuthStore();

    if (error.response?.status !== 401 || !original) return Promise.reject(error);

    // Access token expiré : on le regénère puis on rejoue la requête une fois
    if (code === "TOKEN_EXPIRED" && !original._retry && auth.isLoggedIn) {
      original._retry = true;
      try {
        const token = await auth.refresh();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        await logout();
        return Promise.reject(error);
      }
    }

    // Les 401 sur routes publiques n'arrivent pas sans token ; si on en avait un, la session est invalide
    if (auth.isLoggedIn) await logout();
    return Promise.reject(error);
  },
);
