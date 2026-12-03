<script setup lang="ts">
import { RouterLink } from "vue-router";
import type { MediaItem } from "../services/movies.service";
import FavoriteButton from "./FavoriteButton.vue";

defineProps<{
  movie: MediaItem;
}>();
</script>

<template>
  <article
    class="group relative h-full min-w-0 overflow-hidden rounded-lg border border-zinc-800/80 bg-zinc-900 transition duration-300 hover:border-zinc-700 hover:shadow-xl hover:shadow-black/40"
  >
    <RouterLink
      class="flex h-full flex-col rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
      :to="{
        name: 'movie-details',
        params: { type: movie.type, id: movie.id },
      }"
      :aria-label="`Voir les détails de ${movie.title}`"
    >
      <div class="aspect-[2/3] overflow-hidden bg-zinc-800">
        <img
          v-if="movie.poster_path"
          class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          :src="`https://image.tmdb.org/t/p/w500${movie.poster_path}`"
          :alt="`Affiche de ${movie.title}`"
          loading="lazy"
        />
        <div
          v-else
          class="flex h-full items-center justify-center px-4 text-center text-sm text-zinc-500"
        >
          Affiche indisponible
        </div>
      </div>

      <div class="flex flex-1 flex-col gap-2 p-3">
        <div class="flex items-start justify-between gap-2">
          <h3 class="line-clamp-2 min-h-10 font-semibold leading-5 text-white">
            {{ movie.title }}
          </h3>
          <span class="shrink-0 rounded bg-[#e50914]/15 px-1.5 py-0.5 text-xs text-red-300">
            {{ movie.type === "tv" ? "Série" : "Film" }}
          </span>
        </div>

        <p v-if="movie.vote_average > 0" class="text-sm font-semibold text-zinc-200">
          <span class="text-[#e50914]" aria-hidden="true">★</span>
          {{ movie.vote_average.toFixed(1) }}/10
        </p>
        <p v-else class="text-sm font-medium text-zinc-400">Pas encore noté</p>

        <p class="line-clamp-2 min-h-10 text-sm leading-5 text-zinc-400">
          {{ movie.overview || "Description indisponible." }}
        </p>
      </div>
    </RouterLink>

    <FavoriteButton
      class="absolute right-2 top-2 z-10"
      :media="movie"
    />
  </article>
</template>
