<script setup lang="ts">
import { onMounted } from "vue";
import FavoriteNotes from "../components/FavoriteNotes.vue";
import MovieCard from "../components/MovieCard.vue";
import { useFavoritesStore } from "../stores/favorites.store";

const favoritesStore = useFavoritesStore();

// Relance le chargement des favoris
function retryFavorites() {
  void favoritesStore.fetchFavorites(true).catch(() => undefined);
}

onMounted(() => {
  void favoritesStore.fetchFavorites().catch(() => undefined);
});
</script>

<template>
  <section class="mx-auto w-full max-w-7xl">
    <header class="mb-8">
      <p class="text-sm font-semibold uppercase tracking-[0.2em] text-[#e50914]">
        Bibliothèque
      </p>
      <h1 class="mt-2 text-3xl font-bold tracking-tight text-white">
        Mes favoris
      </h1>
    </header>

    <p v-if="favoritesStore.loading" class="py-16 text-center text-zinc-400">
      Chargement de vos favoris...
    </p>

    <div
      v-else-if="favoritesStore.error"
      class="rounded-lg bg-red-950/40 px-4 py-8 text-center text-red-300"
      role="alert"
    >
      <p>{{ favoritesStore.error }}</p>
      <button
        type="button"
        class="mt-4 font-semibold text-white underline decoration-[#e50914] underline-offset-4"
        @click="retryFavorites"
      >
        Réessayer
      </button>
    </div>

    <p
      v-else-if="favoritesStore.favorites.length === 0"
      class="rounded-lg bg-zinc-900 px-4 py-12 text-center text-zinc-400"
    >
      Vous n’avez encore ajouté aucun film ou série à vos favoris.
    </p>

    <div
      v-else
      class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
    >
      <div
        v-for="media in favoritesStore.favorites"
        :key="`${media.type}-${media.id}`"
        class="min-w-0 [&>article]:h-auto"
      >
        <!-- MovieCard est en h-full : ici elle doit garder sa hauteur naturelle, sinon les notes débordent de la cellule -->
        <MovieCard :movie="media" />
        <FavoriteNotes :favorite="media" />
      </div>
    </div>
  </section>
</template>
