<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import CastCard from "../components/CastCard.vue";
import DetailInfoItem from "../components/DetailInfoItem.vue";
import FavoriteButton from "../components/FavoriteButton.vue";
import MovieCard from "../components/MovieCard.vue";
import {
  getMovieDetails,
  type MediaDetails,
  type MediaType,
} from "../services/movies.service";

const route = useRoute();
const mediaDetails = ref<MediaDetails | null>(null);
const loading = ref(false);
const error = ref("");
const castCarousel = ref<HTMLElement | null>(null);
const recommendationsCarousel = ref<HTMLElement | null>(null);
const trailerDialog = ref<HTMLElement | null>(null);
const closeTrailerButton = ref<HTMLButtonElement | null>(null);
const trailerOpen = ref(false);
const selectedTrailer = computed(() => mediaDetails.value?.trailers[0] ?? null);
const castCarouselState = ref(createCarouselState());
const recommendationsCarouselState = ref(createCarouselState());
let latestDetailsRequest = 0;
let previousActiveElement: HTMLElement | null = null;
let carouselResizeObserver: ResizeObserver | null = null;

interface CarouselState {
  hasOverflow: boolean;
  canScrollLeft: boolean;
  canScrollRight: boolean;
}

const statusTranslations: Record<string, string> = {
  Released: "Sorti",
  "Returning Series": "Série en cours",
  Ended: "Terminée",
  Canceled: "Annulée",
  "In Production": "En production",
  Planned: "Planifié",
  "Post Production": "Postproduction",
  Rumored: "En projet",
  Pilot: "Pilote",
};

const languageTranslations: Record<string, string> = {
  ar: "Arabe",
  de: "Allemand",
  en: "Anglais",
  es: "Espagnol",
  fr: "Français",
  hi: "Hindi",
  it: "Italien",
  ja: "Japonais",
  ko: "Coréen",
  pt: "Portugais",
  ru: "Russe",
  zh: "Chinois",
};

// Crée l'état initial d'un carrousel
function createCarouselState(): CarouselState {
  return {
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
  };
}

// Vérifie les paramètres puis charge les détails
async function fetchMediaDetails() {
  const requestId = ++latestDetailsRequest;
  const typeParam = route.params.type;
  const idParam = route.params.id;

  trailerOpen.value = false;
  mediaDetails.value = null;
  error.value = "";

  if (
    typeof typeParam !== "string"
    || (typeParam !== "movie" && typeParam !== "tv")
    || typeof idParam !== "string"
    || !/^[1-9]\d*$/.test(idParam)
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

// Formate une date pour l'affichage
function formatDate(date: string) {
  if (!date) {
    return "";
  }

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

// Formate un montant en dollars
function formatMoney(amount: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

// Traduit le statut de l'œuvre
function formatStatus(status: string) {
  return statusTranslations[status] ?? status;
}

// Traduit la langue originale
function formatLanguage(language: string) {
  return languageTranslations[language] ?? language.toUpperCase();
}

// Fait défiler un carrousel horizontal
function scrollCarousel(container: HTMLElement | null, direction: number) {
  if (!container) {
    return;
  }

  container.scrollBy({
    left: direction * Math.min(container.clientWidth * 0.8, 700),
    behavior: "smooth",
  });
}

// Met à jour la navigation d'un carrousel
function updateCarouselState(
  container: HTMLElement | null,
  state: CarouselState,
) {
  if (!container) {
    Object.assign(state, createCarouselState());
    return;
  }

  const maximumScroll = container.scrollWidth - container.clientWidth;
  const hasOverflow = maximumScroll > 1;

  Object.assign(state, {
    hasOverflow,
    canScrollLeft: hasOverflow && container.scrollLeft > 1,
    canScrollRight: hasOverflow && container.scrollLeft < maximumScroll - 1,
  });
}

// Met à jour tous les carrousels
function updateCarousels() {
  updateCarouselState(castCarousel.value, castCarouselState.value);
  updateCarouselState(recommendationsCarousel.value, recommendationsCarouselState.value);
}

// Gère la navigation clavier d'un carrousel
function handleCarouselKeydown(event: KeyboardEvent, container: HTMLElement | null) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
    return;
  }

  event.preventDefault();
  scrollCarousel(container, event.key === "ArrowLeft" ? -1 : 1);
}

// Observe la taille des carrousels
async function initializeCarousels() {
  await nextTick();
  carouselResizeObserver?.disconnect();

  if (typeof ResizeObserver !== "undefined") {
    carouselResizeObserver = new ResizeObserver(updateCarousels);

    if (castCarousel.value) {
      carouselResizeObserver.observe(castCarousel.value);
    }

    if (recommendationsCarousel.value) {
      carouselResizeObserver.observe(recommendationsCarousel.value);
    }
  }

  updateCarousels();
}

// Ouvre la modale de la bande-annonce
async function openTrailer() {
  if (!selectedTrailer.value) {
    return;
  }

  previousActiveElement = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;
  trailerOpen.value = true;
  await nextTick();
  closeTrailerButton.value?.focus();
}

// Ferme la modale de la bande-annonce
function closeTrailer() {
  trailerOpen.value = false;
  previousActiveElement?.focus();
}

// Gère le clavier dans la modale
function handleTrailerKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    closeTrailer();
    return;
  }

  if (event.key !== "Tab" || !trailerDialog.value) {
    return;
  }

  const focusableElements = Array.from(
    trailerDialog.value.querySelectorAll<HTMLElement>(
      'button:not([disabled]), iframe, [href], [tabindex]:not([tabindex="-1"])',
    ),
  );
  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement?.focus();
  } else if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement?.focus();
  }
}

watch(
  () => [route.params.type, route.params.id],
  () => {
    void fetchMediaDetails();
  },
  { immediate: true },
);

watch(trailerOpen, (isOpen) => {
  document.body.style.overflow = isOpen ? "hidden" : "";
});

watch(mediaDetails, () => {
  void initializeCarousels();
});

onBeforeUnmount(() => {
  carouselResizeObserver?.disconnect();
  document.body.style.overflow = "";
});
</script>

<template>
  <section class="mx-auto -mt-4 min-h-[65vh] w-full max-w-[1400px] py-2 sm:-mt-3 sm:py-3 lg:py-4">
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

    <div v-else-if="mediaDetails" class="space-y-8 lg:space-y-10">
      <section
        class="grid items-start gap-6 md:grid-cols-[250px_minmax(0,1fr)] md:gap-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-10"
        aria-labelledby="media-title"
      >
        <div class="mx-auto w-full max-w-[250px] overflow-hidden rounded-lg bg-zinc-900 md:mx-0 lg:max-w-[280px]">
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
          <p class="text-sm font-semibold uppercase tracking-[0.18em] text-[#e50914]">
            {{ mediaDetails.type === "tv" ? "Série" : "Film" }}
          </p>
          <h1
            id="media-title"
            class="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.75rem]"
          >
            {{ mediaDetails.title }}
          </h1>
          <p
            v-if="mediaDetails.original_title && mediaDetails.original_title !== mediaDetails.title"
            class="mt-2 text-sm text-zinc-400"
          >
            Titre original : {{ mediaDetails.original_title }}
          </p>

          <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <span
              v-if="mediaDetails.vote_count > 0"
              class="inline-flex items-center gap-1.5 text-lg font-bold text-white"
            >
              <span class="text-[#e50914]" aria-hidden="true">★</span>
              {{ mediaDetails.vote_average.toFixed(1) }}/10
            </span>
            <span v-else class="text-sm font-medium text-zinc-400">
              Pas encore noté
            </span>
            <span v-if="mediaDetails.vote_count > 0" class="text-sm text-zinc-500">
              {{ new Intl.NumberFormat("fr-FR").format(mediaDetails.vote_count) }} votes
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

          <p v-if="mediaDetails.creators.length" class="mt-4 text-sm text-zinc-300">
            <span class="font-semibold text-white">
              {{ mediaDetails.type === "tv" ? "Création" : "Réalisation" }} :
            </span>
            {{ mediaDetails.creators.map((creator) => creator.name).join(", ") }}
          </p>

          <div class="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <FavoriteButton
              class="w-full sm:w-auto"
              :media="mediaDetails"
              show-label
            />
            <button
              v-if="selectedTrailer"
              type="button"
              class="inline-flex w-full items-center justify-center gap-2 rounded-md border border-zinc-600 bg-zinc-900 px-5 py-2.5 font-semibold text-white transition hover:border-[#e50914] hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 sm:w-auto"
              @click="openTrailer"
            >
              <svg class="size-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
              Voir la bande-annonce
            </button>
          </div>

          <div v-if="mediaDetails.overview" class="mt-6 border-t border-zinc-800 pt-5">
            <h2 class="flex items-center gap-3 text-xl font-bold text-white">
              <span class="h-6 w-1 rounded-full bg-[#e50914]" aria-hidden="true"></span>
              Synopsis
            </h2>
            <p class="mt-2.5 max-w-4xl text-base leading-7 text-zinc-300">
              {{ mediaDetails.overview }}
            </p>
          </div>
        </div>
      </section>

      <section v-if="mediaDetails.cast.length" aria-labelledby="cast-title">
        <div class="mb-4 flex items-center justify-between gap-4">
          <h2 id="cast-title" class="flex items-center gap-3 text-xl font-bold text-white sm:text-2xl">
            <span class="h-7 w-1 rounded-full bg-[#e50914]" aria-hidden="true"></span>
            Casting principal
          </h2>
          <div v-if="castCarouselState.hasOverflow" class="hidden gap-2 md:flex">
            <button
              type="button"
              class="flex size-9 items-center justify-center rounded-full border border-zinc-700 text-white transition hover:border-[#e50914] hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:border-zinc-800 disabled:text-zinc-700 disabled:hover:bg-transparent"
              :disabled="!castCarouselState.canScrollLeft"
              aria-controls="cast-carousel"
              aria-label="Faire défiler le casting vers la gauche"
              @click="scrollCarousel(castCarousel, -1)"
            >
              <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" aria-hidden="true">
                <path d="m15 18-6-6 6-6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              class="flex size-9 items-center justify-center rounded-full border border-zinc-700 text-white transition hover:border-[#e50914] hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:border-zinc-800 disabled:text-zinc-700 disabled:hover:bg-transparent"
              :disabled="!castCarouselState.canScrollRight"
              aria-controls="cast-carousel"
              aria-label="Faire défiler le casting vers la droite"
              @click="scrollCarousel(castCarousel, 1)"
            >
              <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" aria-hidden="true">
                <path d="m9 18 6-6-6-6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </div>
        <div
          id="cast-carousel"
          ref="castCarousel"
          class="flex snap-x snap-mandatory items-start gap-3 overflow-x-auto scroll-smooth [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 [&::-webkit-scrollbar]:hidden sm:gap-4"
          tabindex="0"
          aria-label="Casting principal"
          @scroll="updateCarouselState(castCarousel, castCarouselState)"
          @keydown="handleCarouselKeydown($event, castCarousel)"
        >
          <CastCard
            v-for="member in mediaDetails.cast"
            :key="member.id"
            class="snap-start"
            :member="member"
          />
        </div>
      </section>

      <section aria-labelledby="information-title">
        <h2 id="information-title" class="flex items-center gap-3 text-xl font-bold text-white sm:text-2xl">
          <span class="h-7 w-1 rounded-full bg-[#e50914]" aria-hidden="true"></span>
          Informations complémentaires
        </h2>
        <dl class="mt-4 grid gap-3 rounded-xl border border-zinc-800 bg-[#121217] p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3 xl:grid-cols-4">
          <DetailInfoItem
            v-if="mediaDetails.release_date"
            icon="calendar"
            :label="mediaDetails.type === 'tv' ? 'Première diffusion' : 'Date de sortie'"
          >
            {{ formatDate(mediaDetails.release_date) }}
          </DetailInfoItem>
          <DetailInfoItem v-if="mediaDetails.runtime" icon="clock" label="Durée">
            {{ formatRuntime(mediaDetails.runtime) }}
          </DetailInfoItem>
          <DetailInfoItem v-if="mediaDetails.status" icon="status" label="Statut">
            {{ formatStatus(mediaDetails.status) }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.original_language"
            icon="language"
            label="Langue originale"
          >
            {{ formatLanguage(mediaDetails.original_language) }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.production_countries.length"
            icon="country"
            label="Pays de production"
          >
            {{ mediaDetails.production_countries.map((country) => country.name).join(", ") }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.production_companies.length"
            class="sm:col-span-2"
            icon="company"
            label="Sociétés de production"
          >
            {{ mediaDetails.production_companies.map((company) => company.name).join(", ") }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.type === 'movie' && mediaDetails.budget"
            icon="money"
            label="Budget"
          >
            {{ formatMoney(mediaDetails.budget) }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.type === 'movie' && mediaDetails.revenue"
            icon="money"
            label="Recettes"
          >
            {{ formatMoney(mediaDetails.revenue) }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.type === 'tv' && mediaDetails.number_of_seasons"
            icon="seasons"
            label="Saisons"
          >
            {{ mediaDetails.number_of_seasons }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.type === 'tv' && mediaDetails.number_of_episodes"
            icon="episodes"
            label="Épisodes"
          >
            {{ mediaDetails.number_of_episodes }}
          </DetailInfoItem>
          <DetailInfoItem
            v-if="mediaDetails.type === 'tv' && mediaDetails.networks.length"
            class="sm:col-span-2"
            icon="network"
            label="Chaînes de diffusion"
          >
            {{ mediaDetails.networks.map((network) => network.name).join(", ") }}
          </DetailInfoItem>
        </dl>
      </section>

      <section
        v-if="mediaDetails.type === 'tv' && mediaDetails.seasons.length"
        aria-labelledby="seasons-title"
      >
        <h2 id="seasons-title" class="flex items-center gap-3 text-xl font-bold text-white sm:text-2xl">
          <span class="h-7 w-1 rounded-full bg-[#e50914]" aria-hidden="true"></span>
          Saisons
        </h2>
        <div class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <article
            v-for="season in mediaDetails.seasons"
            :key="season.id"
            class="flex min-w-0 gap-3 rounded-lg border border-zinc-800 bg-[#121217] p-3"
          >
            <div class="w-20 shrink-0 overflow-hidden rounded-md bg-zinc-900 sm:w-24">
              <img
                v-if="season.poster_path"
                class="aspect-[2/3] h-full w-full object-cover"
                :src="`https://image.tmdb.org/t/p/w300${season.poster_path}`"
                :alt="`Affiche de ${season.name}`"
                loading="lazy"
              />
              <div
                v-else
                class="flex aspect-[2/3] items-center justify-center px-2 text-center text-xs text-zinc-500"
              >
                Affiche indisponible
              </div>
            </div>
            <div class="min-w-0 py-0.5">
              <h3 class="font-bold text-white">{{ season.name }}</h3>
              <p class="mt-1 text-sm text-zinc-400">
                <span v-if="season.air_date">{{ formatDate(season.air_date) }} · </span>
                {{ season.episode_count }} épisode{{ season.episode_count > 1 ? "s" : "" }}
              </p>
              <p v-if="season.overview" class="mt-2 line-clamp-3 text-sm leading-5 text-zinc-300">
                {{ season.overview }}
              </p>
            </div>
          </article>
        </div>
      </section>

      <section v-if="mediaDetails.recommendations.length" aria-labelledby="recommendations-title">
        <div class="mb-4 flex items-center justify-between gap-4">
          <h2 id="recommendations-title" class="flex items-center gap-3 text-xl font-bold text-white sm:text-2xl">
            <span class="h-7 w-1 rounded-full bg-[#e50914]" aria-hidden="true"></span>
            Vous pourriez aussi aimer
          </h2>
          <div v-if="recommendationsCarouselState.hasOverflow" class="hidden gap-2 md:flex">
            <button
              type="button"
              class="flex size-9 items-center justify-center rounded-full border border-zinc-700 text-white transition hover:border-[#e50914] hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:border-zinc-800 disabled:text-zinc-700 disabled:hover:bg-transparent"
              :disabled="!recommendationsCarouselState.canScrollLeft"
              aria-controls="recommendations-carousel"
              aria-label="Faire défiler les recommandations vers la gauche"
              @click="scrollCarousel(recommendationsCarousel, -1)"
            >
              <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" aria-hidden="true">
                <path d="m15 18-6-6 6-6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              class="flex size-9 items-center justify-center rounded-full border border-zinc-700 text-white transition hover:border-[#e50914] hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:border-zinc-800 disabled:text-zinc-700 disabled:hover:bg-transparent"
              :disabled="!recommendationsCarouselState.canScrollRight"
              aria-controls="recommendations-carousel"
              aria-label="Faire défiler les recommandations vers la droite"
              @click="scrollCarousel(recommendationsCarousel, 1)"
            >
              <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" aria-hidden="true">
                <path d="m9 18 6-6-6-6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </div>
        <div
          id="recommendations-carousel"
          ref="recommendationsCarousel"
          class="flex snap-x snap-mandatory items-start gap-3 overflow-x-auto scroll-smooth [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 [&::-webkit-scrollbar]:hidden sm:gap-4"
          tabindex="0"
          aria-label="Recommandations"
          @scroll="updateCarouselState(recommendationsCarousel, recommendationsCarouselState)"
          @keydown="handleCarouselKeydown($event, recommendationsCarousel)"
        >
          <div
            v-for="recommendation in mediaDetails.recommendations"
            :key="`${recommendation.type}-${recommendation.id}`"
            class="w-40 shrink-0 snap-start sm:w-44 lg:w-48"
          >
            <MovieCard :movie="recommendation" />
          </div>
        </div>
      </section>
    </div>

    <div
      v-else
      class="rounded-lg bg-zinc-900 px-6 py-12 text-center text-zinc-400"
    >
      Aucune information n’est disponible pour cette œuvre.
    </div>

    <Teleport to="body">
      <div
        v-if="trailerOpen && selectedTrailer"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8"
        @click.self="closeTrailer"
      >
        <section
          ref="trailerDialog"
          class="w-full max-w-5xl rounded-lg bg-zinc-950 p-4 shadow-2xl sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trailer-title"
          @keydown="handleTrailerKeydown"
        >
          <div class="mb-4 flex items-center justify-between gap-4">
            <h2 id="trailer-title" class="line-clamp-1 text-lg font-bold text-white sm:text-xl">
              {{ selectedTrailer.name }}
            </h2>
            <button
              ref="closeTrailerButton"
              type="button"
              class="flex size-10 shrink-0 items-center justify-center rounded-full border border-zinc-700 text-xl text-white transition hover:border-[#e50914] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              aria-label="Fermer la bande-annonce"
              @click="closeTrailer"
            >×</button>
          </div>
          <div class="aspect-video overflow-hidden rounded-md bg-black">
            <iframe
              class="h-full w-full"
              :src="`https://www.youtube-nocookie.com/embed/${selectedTrailer.key}?autoplay=1`"
              :title="selectedTrailer.name"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen
            />
          </div>
        </section>
      </div>
    </Teleport>
  </section>
</template>
