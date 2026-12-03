<script setup lang="ts">
import type { CastMember } from "../services/movies.service";

defineProps<{
  member: CastMember;
}>();
</script>

<template>
  <article class="w-32 shrink-0 self-start overflow-hidden rounded-lg border border-zinc-800 bg-[#121217] sm:w-36">
    <div class="aspect-[4/5] bg-zinc-800">
      <img
        v-if="member.profile_path"
        class="h-full w-full object-cover"
        :src="`https://image.tmdb.org/t/p/w342${member.profile_path}`"
        :alt="`Photo de ${member.name}`"
        loading="lazy"
      />
      <div
        v-else
        class="flex h-full items-center justify-center px-4 text-center text-sm text-zinc-500"
        aria-hidden="true"
      >
        Photo indisponible
      </div>
    </div>

    <div class="p-2.5">
      <h3 class="line-clamp-1 text-sm font-semibold leading-5 text-white sm:text-base">
        {{ member.name }}
      </h3>
      <p v-if="member.character" class="mt-0.5 line-clamp-1 text-xs leading-4 text-zinc-400 sm:text-sm">
        {{ member.character }}
      </p>
    </div>
  </article>
</template>
