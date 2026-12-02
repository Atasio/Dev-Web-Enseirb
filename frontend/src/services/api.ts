import axios from "axios";
import type { AxiosError, InternalAxiosRequestConfig } from "axios";
import router from "../router";
import { tokenStorage } from "./token";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";

export const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
});

// Instance dédiée aux routes d'auth (/api/auth), sans intercepteurs de refresh
export const authApi = axios.create({
  baseURL: `${API_URL}/auth`,
  timeout: 10000,
});

// Ajoute l'access token à chaque requête
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Une seule régénération à la fois, partagée entre les requêtes simultanées
let refreshPromise: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  refreshPromise ??= authApi
    .post<{ accessToken: string; refreshToken: string }>("/refresh", {
      refreshToken: tokenStorage.getRefresh(),
    })
    .then((res) => {
      // Rotation : le backend renvoie aussi un nouveau refresh token, l'ancien est mort
      tokenStorage.setTokens(res.data.accessToken, res.data.refreshToken);
      return res.data.accessToken;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

function logout() {
  tokenStorage.clear();
  router.push({ name: "login" });
}

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: { code?: string } }>) => {
    const original = error.config as RetriableConfig | undefined;
    const code = error.response?.data?.error?.code;

    if (error.response?.status !== 401 || !original) return Promise.reject(error);

    // Access token expiré : on le regénère puis on rejoue la requête une fois
    if (code === "TOKEN_EXPIRED" && !original._retry && tokenStorage.getRefresh()) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        logout();
        return Promise.reject(error);
      }
    }

    logout();
    return Promise.reject(error);
  },
);
