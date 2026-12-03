<script setup lang="ts">
import { computed, onMounted } from "vue";
import { storeToRefs } from "pinia";
import MovieCard from "../components/MovieCard.vue";
import { useMoviesStore } from "../stores/movies.store";

const moviesStore = useMoviesStore();
const {
  query,
  popularMovies,
  searchResults,
  isSearching,
  loading,
  error,
} = storeToRefs(moviesStore);

const displayedMovies = computed(() =>
  isSearching.value ? searchResults.value : popularMovies.value,
);

const sectionTitle = computed(() =>
  isSearching.value
    ? `Résultats pour « ${query.value} »`
    : "Populaires en ce moment",
);

onMounted(() => {
  void moviesStore.fetchPopularMovies();
});
</script>

<template>
  <div class="w-full">
    <header class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
        À découvrir
      </h1>
      <p class="mt-1.5 text-sm text-zinc-400 sm:text-base">
        Le meilleur du cinéma et des séries, au même endroit.
      </p>
    </header>

    <section aria-live="polite">
      <h2 class="mb-5 flex items-center gap-3 text-lg font-bold text-white sm:text-xl">
        <span class="h-6 w-1 rounded-full bg-[#e50914]" aria-hidden="true"></span>
        <span>{{ sectionTitle }}</span>
      </h2>

      <p v-if="loading" class="py-16 text-center text-zinc-400">
        {{ isSearching ? "Recherche en cours..." : "Chargement des films..." }}
      </p>

      <p v-else-if="error" class="rounded-lg bg-red-950/40 px-4 py-8 text-center text-red-300">
        {{ error }}
      </p>

      <p
        v-else-if="displayedMovies.length === 0"
        class="rounded-lg bg-zinc-900 px-4 py-12 text-center text-zinc-400"
      >
        {{ isSearching
          ? "Aucun film ou série ne correspond à cette recherche."
          : "Aucun film populaire n’est disponible." }}
      </p>

      <div
        v-else
        class="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6"
      >
        <MovieCard
          v-for="movie in displayedMovies"
          :key="`${movie.type}-${movie.id}`"
          :movie="movie"
        />
      </div>
    </section>
  </div>
</template>
