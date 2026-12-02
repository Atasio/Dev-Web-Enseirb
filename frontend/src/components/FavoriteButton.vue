<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { MediaItem } from "../services/movies.service";
import { useAuthStore } from "../stores/auth.store";
import { useFavoritesStore } from "../stores/favorites.store";

const props = withDefaults(defineProps<{
  media: MediaItem;
  showLabel?: boolean;
}>(), {
  showLabel: false,
});

const route = useRoute();
const router = useRouter();
const favoritesStore = useFavoritesStore();
const auth = useAuthStore();

const favorite = computed(() =>
  favoritesStore.isFavorite(props.media.type, props.media.id),
);
const pending = computed(() =>
  favoritesStore.loading || favoritesStore.isPending(props.media.type, props.media.id),
);

// Ajoute ou supprime le favori
async function toggleFavorite() {
  if (!auth.isLoggedIn) {
    await router.push({
      name: "login",
      query: { redirect: route.fullPath },
    });
    return;
  }

  try {
    if (favorite.value) {
      await favoritesStore.remove(props.media);
      return;
    }

    await favoritesStore.add(props.media);
  } catch {
    return;
  }
}

onMounted(() => {
  void favoritesStore.fetchFavorites().catch(() => undefined);
});
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center justify-center gap-2 rounded-md font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-wait disabled:opacity-60"
    :class="showLabel
      ? 'bg-[#e50914] px-5 py-2.5 text-white hover:bg-[#f6121d]'
      : 'size-10 rounded-full bg-black/75 text-white hover:bg-[#e50914]'"
    :disabled="pending"
    :aria-pressed="favorite"
    :aria-label="favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'"
    :title="favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'"
    @click.prevent.stop="toggleFavorite"
  >
    <svg
      class="size-5"
      viewBox="0 0 24 24"
      :fill="favorite ? 'currentColor' : 'none'"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
    </svg>
    <span v-if="showLabel">
      {{ favorite ? "Retirer des favoris" : "Ajouter aux favoris" }}
    </span>
  </button>
</template>
