<script setup lang="ts">
import { computed, onMounted, watch } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import SearchBar from "./components/SearchBar.vue";
import { storeToRefs } from "pinia";
import { useAuthStore } from "./stores/auth.store";
import { useFavoritesStore } from "./stores/favorites.store";

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const { isLoggedIn } = storeToRefs(authStore);
const favoritesStore = useFavoritesStore();
const isAuthPage = computed(() => route.name === "login" || route.name === "register");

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
      class="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-5 py-4 sm:px-8 lg:px-10"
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
          class="flex items-center gap-2 text-sm font-semibold sm:gap-3"
          aria-label="Navigation principale"
        >
          <RouterLink
            class="inline-flex items-center gap-2 rounded-md px-2.5 py-2 text-zinc-300 transition hover:bg-white/5 hover:text-white"
            to="/favorites"
          >
            <svg
              class="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            Favoris
          </RouterLink>
          <button
            v-if="isLoggedIn"
            class="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            type="button"
            @click="handleLogout"
          >
            <svg
              class="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5m5 5H3m10-9h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            Déconnexion
          </button>

          <RouterLink
            v-else
            class="inline-flex items-center gap-2 rounded-md bg-[#e50914] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            to="/login"
          >
            <svg
              class="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            Connexion
          </RouterLink>
        </nav>
      </div>
    </header>

    <main
      class="flex-1"
      :class="isAuthPage ? 'relative flex overflow-x-hidden' : 'px-5 py-8 sm:px-8 lg:px-10'"
    >
      <RouterView />
    </main>

    <footer
      v-if="!isAuthPage"
      class="border-t border-zinc-800 px-5 py-6 text-center text-sm text-zinc-600"
    >
      Projet web SeenFlix
    </footer>
  </div>
</template>
