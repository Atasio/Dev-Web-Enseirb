import { ref } from "vue";

const ACCESS_KEY = "accessToken";
const REFRESH_KEY = "refreshToken";

// Réactif : permet à l'interface (navbar) de réagir à la connexion/déconnexion
export const isLoggedIn = ref(!!localStorage.getItem(REFRESH_KEY));

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setTokens(accessToken: string, refreshToken?: string) {
    localStorage.setItem(ACCESS_KEY, accessToken);
    if (refreshToken) {
      localStorage.setItem(REFRESH_KEY, refreshToken);
      isLoggedIn.value = true;
    }
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    isLoggedIn.value = false;
  },
  // Une session existe tant qu'on a un refresh token
  hasSession: () => !!localStorage.getItem(REFRESH_KEY),
};
