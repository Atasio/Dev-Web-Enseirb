import { createPinia } from "pinia";
import { createApp } from "vue";

import App from "./App.vue";
import router from "./router";
import { useAuthStore } from "./stores/auth.store";
import "./styles.css";

const app = createApp(App).use(createPinia()).use(router);

// Connexion, déconnexion ou rotation des tokens faite dans un autre onglet : on resynchronise
window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === "accessToken" || event.key === "refreshToken") {
    useAuthStore().syncFromStorage();
  }
});

app.mount("#app");
