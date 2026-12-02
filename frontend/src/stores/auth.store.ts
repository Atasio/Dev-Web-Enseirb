import { defineStore } from "pinia";
import { authApi } from "../services/authApi";

const ACCESS_KEY = "accessToken";
const REFRESH_KEY = "refreshToken";

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

// Une seule régénération à la fois, partagée entre les requêtes simultanées
let refreshPromise: Promise<string> | null = null;

// Lit l'id utilisateur dans le payload du JWT (sans vérifier la signature : réservé à l'affichage/synchronisation)
function readUserId(token: string | null): number | null {
  try {
    const payload = JSON.parse(atob(token!.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.id === "number" ? payload.id : null;
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore("auth", {
  state: () => ({
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  }),

  getters: {
    // Une session existe tant qu'on a un refresh token
    isLoggedIn: (state) => !!state.refreshToken,
    // Stable à travers la rotation des refresh tokens (contrairement au token lui-même)
    userId: (state) => readUserId(state.refreshToken),
  },

  actions: {
    setTokens({ accessToken, refreshToken }: Tokens) {
      this.accessToken = accessToken;
      this.refreshToken = refreshToken;
      localStorage.setItem(ACCESS_KEY, accessToken);
      localStorage.setItem(REFRESH_KEY, refreshToken);
    },

    clear() {
      this.accessToken = null;
      this.refreshToken = null;
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
    },

    // Recharge l'état depuis localStorage (changement fait dans un autre onglet)
    syncFromStorage() {
      this.accessToken = localStorage.getItem(ACCESS_KEY);
      this.refreshToken = localStorage.getItem(REFRESH_KEY);
    },

    async register(email: string, password: string) {
      await authApi.post("/register", { email, password });
    },

    async login(email: string, password: string) {
      const { data } = await authApi.post<Tokens>("/login", { email, password });
      this.setTokens(data);
    },

    // Révoque le refresh token côté serveur, puis efface la session locale
    async logout() {
      const refreshToken = this.refreshToken;
      try {
        if (refreshToken) await authApi.post("/logout", { refreshToken });
      } finally {
        this.clear();
      }
    },

    // Régénère l'access token ; le refresh token est renouvelé (rotation) à chaque appel.
    // Rejette si la session n'est plus valide (l'appelant doit alors déconnecter).
    refresh(): Promise<string> {
      refreshPromise ??= (async () => {
        // Un autre onglet a pu renouveler les tokens entre-temps : on part toujours de la valeur la plus récente
        this.syncFromStorage();
        const used = this.refreshToken;
        if (!used) throw new Error("Pas de session");

        try {
          const { data } = await authApi.post<Tokens>("/refresh", { refreshToken: used });
          this.setTokens(data);
          return data.accessToken;
        } catch (error) {
          // Si un autre onglet a déjà fait la rotation, on adopte ses tokens au lieu de déconnecter
          this.syncFromStorage();
          if (this.refreshToken && this.refreshToken !== used && this.accessToken) {
            return this.accessToken;
          }
          throw error;
        }
      })().finally(() => {
        refreshPromise = null;
      });
      return refreshPromise;
    },
  },
});
