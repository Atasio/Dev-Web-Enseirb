import axios from "axios";
import { authApi } from "./api";
import { tokenStorage } from "./token";

export async function login(email: string, password: string) {
  const { data } = await authApi.post<{ accessToken: string; refreshToken: string }>("/login", { email, password });
  tokenStorage.setTokens(data.accessToken, data.refreshToken);
}

// Révoque le refresh token côté serveur, puis efface la session locale
export async function logout() {
  const refreshToken = tokenStorage.getRefresh();
  try {
    if (refreshToken) await authApi.post("/logout", { refreshToken });
  } finally {
    tokenStorage.clear();
  }
}

export async function register(email: string, password: string) {
  await authApi.post("/register", { email, password });
}

// Extrait un message lisible d'une erreur renvoyée par l'API
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const apiError = err.response?.data?.error;
    if (apiError?.details?.length) return apiError.details.map((d: { message: string }) => d.message).join(" ");
    if (apiError?.message) return apiError.message;
    if (!err.response) return "Impossible de joindre le serveur.";
  }
  return "Une erreur est survenue.";
}
