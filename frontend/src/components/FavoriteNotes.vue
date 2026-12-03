<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { FavoriteItem } from "../services/favorites.service";
import { getErrorMessage } from "../services/auth.service";
import { useFavoritesStore } from "../stores/favorites.store";

const MAX_COMMENT_LENGTH = 500;

const props = defineProps<{
  favorite: FavoriteItem;
}>();

const favoritesStore = useFavoritesStore();

const comment = ref(props.favorite.comment ?? "");
const error = ref("");

const saving = computed(() => favoritesStore.isPending(props.favorite.type, props.favorite.id));
const commentChanged = computed(() => comment.value.trim() !== (props.favorite.comment ?? ""));

// Garde le champ synchronisé si le favori est rechargé
watch(() => props.favorite.comment, (value) => {
  comment.value = value ?? "";
});

// Note : recliquer sur la note actuelle l’efface
async function setRating(value: number) {
  error.value = "";

  try {
    await favoritesStore.update(props.favorite, {
      rating: props.favorite.rating === value ? null : value,
    });
  } catch (err) {
    error.value = getErrorMessage(err);
  }
}

async function saveComment() {
  error.value = "";

  try {
    await favoritesStore.update(props.favorite, { comment: comment.value });
  } catch (err) {
    error.value = getErrorMessage(err);
  }
}
</script>

<template>
  <div class="mt-2 space-y-2 rounded-lg bg-zinc-900 p-3">
    <div class="flex items-center gap-1" role="group" aria-label="Ma note">
      <button
        v-for="star in 5"
        :key="star"
        type="button"
        class="text-xl leading-none transition hover:scale-110 disabled:cursor-wait"
        :class="star <= (favorite.rating ?? 0) ? 'text-yellow-400' : 'text-zinc-600 hover:text-zinc-400'"
        :aria-label="`Noter ${star} sur 5`"
        :aria-pressed="favorite.rating === star"
        :disabled="saving"
        @click="setRating(star)"
      >
        ★
      </button>
      <span class="ml-1 text-xs text-zinc-500">
        {{ favorite.rating ? `${favorite.rating}/5` : "Pas de note" }}
      </span>
    </div>

    <label class="block">
      <span class="sr-only">Mon commentaire sur {{ favorite.title }}</span>
      <textarea
        v-model="comment"
        rows="2"
        :maxlength="MAX_COMMENT_LENGTH"
        placeholder="Ajouter un commentaire…"
        class="w-full resize-none rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-sm text-zinc-200 placeholder:text-zinc-600 focus:border-[#e50914] focus:outline-none"
      />
    </label>

    <div class="flex items-center justify-between gap-2">
      <span class="text-xs text-zinc-600">{{ comment.length }}/{{ MAX_COMMENT_LENGTH }}</span>
      <button
        v-if="commentChanged"
        type="button"
        class="rounded bg-[#e50914] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-60"
        :disabled="saving"
        @click="saveComment"
      >
        {{ saving ? "Enregistrement…" : "Enregistrer" }}
      </button>
    </div>

    <p v-if="error" class="text-xs text-red-400" role="alert">{{ error }}</p>
  </div>
</template>
