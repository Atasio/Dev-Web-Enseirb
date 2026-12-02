<script setup lang="ts">
import { onMounted, watch } from "vue";
import { RouterLink, RouterView, useRouter } from "vue-router";
import SearchBar from "./components/SearchBar.vue";
import { storeToRefs } from "pinia";
import { useAuthStore } from "./stores/auth.store";
import { useFavoritesStore } from "./stores/favorites.store";

const router = useRouter();
const authStore = useAuthStore();
const { isLoggedIn } = storeToRefs(authStore);
const favoritesStore = useFavoritesStore();

// Déconnecte l'utilisateur et redirige vers la connexion
async function handleLogout() {
  await authStore.logout();
  await router.push({ name: "login" });
}

watch(isLoggedIn, (loggedIn) => {
  favoritesStore.reset();

  if (loggedIn) {
    void favoritesStore.fetchFavorites().catch(() => undefined);
  }
});

onMounted(() => {
  if (isLoggedIn.value) {
    void favoritesStore.fetchFavorites().catch(() => undefined);
  }
});
</script>

<template>
  <div class="flex min-h-screen flex-col bg-[#0b0b10] text-zinc-100">
    <header
      class="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-5 py-4 sm:px-8 lg:px-16"
    >
      <RouterLink
        class="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#e50914]"
        to="/"
      >
        <!-- alt vide : le texte "SeenFlix" à côté suffit pour les lecteurs d'écran -->
        <img src="/logo.png" alt="" class="h-9 w-9 rounded-lg" />
        SeenFlix
      </RouterLink>

      <div class="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-4">
        <SearchBar class="order-2 w-full sm:order-none sm:w-auto" />

        <nav
          class="flex items-center gap-4 text-sm font-medium text-zinc-400 sm:text-base"
          aria-label="Navigation principale"
        >
          <RouterLink class="transition hover:text-white" to="/favorites">
            Favoris
          </RouterLink>
          <button
            v-if="isLoggedIn"
            class="cursor-pointer transition hover:text-white"
            type="button"
            @click="handleLogout"
          >
            Déconnexion
          </button>

          <RouterLink
            v-else
            class="transition hover:text-white"
            to="/login"
          >
            Connexion
          </RouterLink>
        </nav>
      </div>
    </header>

    <main class="flex-1 px-5 py-8 sm:px-8 lg:px-16">
      <RouterView />
    </main>

    <footer class="border-t border-zinc-800 px-5 py-6 text-center text-sm text-zinc-600">
      Projet web SeenFlix
    </footer>
  </div>
</template>
