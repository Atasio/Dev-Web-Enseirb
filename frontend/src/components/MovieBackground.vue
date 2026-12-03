<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { storeToRefs } from "pinia";
import { useMoviesStore } from "../stores/movies.store";

const moviesStore = useMoviesStore();
const { popularMovies } = storeToRefs(moviesStore);
const failedImages = ref(new Set<string>());

const backgroundMovies = computed(() => {
  const uniquePaths = new Set<string>();

  return popularMovies.value
    .filter((movie) => {
      if (
        !movie.backdrop_path
        || !movie.backdrop_path.startsWith("/")
        || failedImages.value.has(movie.backdrop_path)
      ) {
        return false;
      }

      if (uniquePaths.has(movie.backdrop_path)) {
        return false;
      }

      uniquePaths.add(movie.backdrop_path);
      return true;
    })
    .slice(0, 15);
});

const movieRows = computed(() => [0, 1, 2].map((rowIndex) =>
  backgroundMovies.value.filter((_, movieIndex) => movieIndex % 3 === rowIndex),
));

// Masque une image indisponible
function handleImageError(path: string) {
  failedImages.value = new Set([...failedImages.value, path]);
}

onMounted(() => {
  void moviesStore.fetchPopularMovies();
});
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden bg-[#09090d]" aria-hidden="true">
    <div
      v-if="backgroundMovies.length"
      class="movie-mosaic absolute -inset-x-[18%] -inset-y-[14%] flex rotate-[-4deg] flex-col justify-center gap-3 opacity-55 sm:gap-4"
    >
      <div
        v-for="(row, rowIndex) in movieRows"
        :key="rowIndex"
        class="overflow-hidden"
      >
        <div
          v-if="row.length"
          class="movie-track flex w-max gap-3 sm:gap-4"
          :class="{ 'movie-track-reverse': rowIndex % 2 === 1 }"
        >
          <div class="flex gap-3 sm:gap-4">
            <div
              v-for="movie in row"
              :key="movie.id"
              class="w-56 shrink-0 overflow-hidden rounded-md border border-white/10 bg-zinc-900 shadow-lg sm:w-72 lg:w-80"
            >
              <img
                class="aspect-video h-full w-full object-cover"
                :src="`https://image.tmdb.org/t/p/w780${movie.backdrop_path}`"
                :alt="movie.title"
                decoding="async"
                @error="handleImageError(movie.backdrop_path!)"
              />
            </div>
          </div>

          <div class="flex gap-3 sm:gap-4">
            <div
              v-for="movie in row"
              :key="`copy-${movie.id}`"
              class="w-56 shrink-0 overflow-hidden rounded-md border border-white/10 bg-zinc-900 shadow-lg sm:w-72 lg:w-80"
            >
              <img
                class="aspect-video h-full w-full object-cover"
                :src="`https://image.tmdb.org/t/p/w780${movie.backdrop_path}`"
                alt=""
                decoding="async"
                @error="handleImageError(movie.backdrop_path!)"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="absolute inset-0 bg-black/40"></div>
    <div class="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.12)_58%,rgba(0,0,0,0.45)_100%)]"></div>
  </div>
</template>

<style scoped>
.movie-track {
  --movie-gap: 0.75rem;
  animation: movie-scroll 48s linear infinite;
  will-change: transform;
}

.movie-track-reverse {
  animation-direction: reverse;
  animation-duration: 55s;
}

@media (min-width: 640px) {
  .movie-track {
    --movie-gap: 1rem;
  }
}

@keyframes movie-scroll {
  from {
    transform: translate3d(0, 0, 0);
  }

  to {
    transform: translate3d(calc(-50% - var(--movie-gap) / 2), 0, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .movie-track {
    animation: none;
    will-change: auto;
  }
}
</style>
