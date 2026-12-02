<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import {
  getMovieDetails,
  type MediaDetails,
  type MediaType,
} from "../services/movies.service";

const route = useRoute();
const mediaDetails = ref<MediaDetails | null>(null);
const loading = ref(false);
const error = ref("");
let latestDetailsRequest = 0;

// Vérifie les paramètres puis charge les détails
async function fetchMediaDetails() {
  const requestId = ++latestDetailsRequest;
  const typeParam = route.params.type;
  const idParam = route.params.id;

  mediaDetails.value = null;
  error.value = "";

  if (
    typeof typeParam !== "string" ||
    (typeParam !== "movie" && typeParam !== "tv") ||
    typeof idParam !== "string" ||
    !/^[1-9]\d*$/.test(idParam)
  ) {
    loading.value = false;
    error.value = "Le type ou l’identifiant demandé est invalide.";
    return;
  }

  loading.value = true;

  try {
    const details = await getMovieDetails(typeParam as MediaType, Number(idParam));

    if (requestId === latestDetailsRequest) {
      mediaDetails.value = details;
    }
  } catch (requestError) {
    if (requestId === latestDetailsRequest) {
      error.value = "Impossible de récupérer les détails de cette œuvre.";
      console.error(requestError);
    }
  } finally {
    if (requestId === latestDetailsRequest) {
      loading.value = false;
    }
  }
}

// Formate une date pour l’affichage
function formatDate(date: string) {
  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsedDate);
}

// Formate une durée en heures et minutes
function formatRuntime(runtime: number) {
  const hours = Math.floor(runtime / 60);
  const minutes = runtime % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }

  return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
}

watch(
  () => [route.params.type, route.params.id],
  () => {
    void fetchMediaDetails();
  },
  { immediate: true },
);
</script>

<template>
  <section class="mx-auto -mt-4 min-h-[65vh] w-full max-w-[1400px] py-2 sm:-mt-3 sm:py-3 lg:py-4">
    <div>
      <p v-if="loading" class="py-24 text-center text-zinc-300" aria-live="polite">
        Chargement des détails...
      </p>

      <div
        v-else-if="error"
        class="mx-auto max-w-xl rounded-lg border border-red-900 bg-red-950/40 px-6 py-10 text-center text-red-200"
        role="alert"
      >
        <p>{{ error }}</p>
        <RouterLink
          class="mt-5 inline-block font-semibold text-white underline decoration-[#e50914] underline-offset-4"
          :to="{ name: 'home' }"
        >
          Revenir au catalogue
        </RouterLink>
      </div>

      <div
        v-else-if="mediaDetails"
        class="grid items-start gap-7 md:grid-cols-[260px_minmax(0,1fr)] md:gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14"
      >
        <div class="mx-auto w-full max-w-[260px] overflow-hidden rounded-lg bg-zinc-900 md:mx-0 lg:max-w-[280px]">
          <img
            v-if="mediaDetails.poster_path"
            class="aspect-[2/3] h-auto w-full object-cover"
            :src="`https://image.tmdb.org/t/p/w500${mediaDetails.poster_path}`"
            :alt="`Affiche de ${mediaDetails.title}`"
          />
          <div
            v-else
            class="flex aspect-[2/3] items-center justify-center px-6 text-center text-zinc-400"
          >
            Affiche indisponible
          </div>
        </div>

        <div class="min-w-0">
          <h1 class="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.75rem]">
            {{ mediaDetails.title }}
          </h1>

          <div class="mt-3 flex flex-wrap items-center gap-4">
            <span class="inline-flex items-center gap-1.5 text-lg font-bold text-white">
              <span class="text-[#e50914]" aria-hidden="true">★</span>
              {{ mediaDetails.vote_average.toFixed(1) }}/10
            </span>
          </div>

          <div v-if="mediaDetails.genres.length" class="mt-3 flex flex-wrap gap-2">
            <span
              v-for="genre in mediaDetails.genres"
              :key="genre.id"
              class="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-sm font-medium text-zinc-200"
            >
              {{ genre.name }}
            </span>
          </div>

          <button
            type="button"
            class="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#e50914] px-5 py-2.5 font-semibold text-white transition hover:bg-[#f6121d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b10] sm:w-auto"
          >
            <svg
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
            </svg>
            Ajouter aux favoris
          </button>

          <div
            class="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-zinc-800 py-4 text-sm sm:grid-cols-3"
          >
            <div>
              <p class="text-zinc-400">Type</p>
              <p class="mt-1 font-semibold text-white">
                {{ mediaDetails.type === "tv" ? "Série" : "Film" }}
              </p>
            </div>
            <div v-if="mediaDetails.release_date">
              <p class="text-zinc-400">
                {{ mediaDetails.type === "tv" ? "Première diffusion" : "Date de sortie" }}
              </p>
              <p class="mt-1 font-semibold text-white">
                {{ formatDate(mediaDetails.release_date) }}
              </p>
            </div>
            <div v-if="mediaDetails.runtime">
              <p class="text-zinc-400">Durée</p>
              <p class="mt-1 font-semibold text-white">
                {{ formatRuntime(mediaDetails.runtime) }}
              </p>
            </div>
            <div v-if="mediaDetails.type === 'tv' && mediaDetails.number_of_seasons">
              <p class="text-zinc-400">Saisons</p>
              <p class="mt-1 font-semibold text-white">
                {{ mediaDetails.number_of_seasons }}
              </p>
            </div>
            <div v-if="mediaDetails.type === 'tv' && mediaDetails.number_of_episodes">
              <p class="text-zinc-400">Épisodes</p>
              <p class="mt-1 font-semibold text-white">
                {{ mediaDetails.number_of_episodes }}
              </p>
            </div>
          </div>

          <div v-if="mediaDetails.overview" class="mt-5">
            <h2 class="text-xl font-bold text-white">Synopsis</h2>
            <p class="mt-2 text-base leading-6 text-zinc-300">
              {{ mediaDetails.overview }}
            </p>
          </div>
        </div>
      </div>

      <div
        v-else
        class="rounded-lg bg-zinc-900 px-6 py-12 text-center text-zinc-400"
      >
        Aucune information n’est disponible pour cette œuvre.
      </div>
    </div>
  </section>
</template>
