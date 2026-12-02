<script setup lang="ts">
type DetailIcon =
  | "calendar"
  | "clock"
  | "status"
  | "language"
  | "country"
  | "company"
  | "money"
  | "seasons"
  | "episodes"
  | "network";

defineProps<{
  icon: DetailIcon;
  label: string;
}>();
</script>

<template>
  <div class="flex min-w-0 gap-3 rounded-lg border border-zinc-800/80 bg-black/20 p-3.5">
    <span
      class="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#e50914]/10 text-[#e50914]"
      aria-hidden="true"
    >
      <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <path v-if="icon === 'calendar'" d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'clock'" d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'status'" d="m8 12 2.5 2.5L16 9m5 3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'language'" d="M3 5h12M9 3v2m-4 4c1.7 3.2 4.1 5.3 7 6.5M13 9c-1.6 3.6-4.4 6.2-8 8m9-3 3 7m4-7-3 7m-2-3h4" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'country'" d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'company'" d="M4 21V5l8-3v19M4 9h8m-8 4h8m-8 4h8m0-9h8v13m-4-9v1m0 3v1" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'money'" d="M12 6v12m3-9.5c-.7-.5-1.7-.8-3-.8-1.7 0-3 .8-3 2s1.1 1.8 3 2.3 3 1.1 3 2.3-1.3 2-3 2c-1.3 0-2.4-.3-3.2-1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'seasons'" d="m12 3 9 5-9 5-9-5 9-5Zm-7.5 9.5L12 17l7.5-4.5M4.5 17 12 21l7.5-4" stroke-linecap="round" stroke-linejoin="round" />
        <path v-else-if="icon === 'episodes'" d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 0h6v6h-6v-6Z" stroke-linejoin="round" />
        <path v-else d="M4 5h16v12H4V5Zm5 16h6M12 17v4M8 9l2.5 2.5L16 8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </span>
    <div class="min-w-0">
      <dt class="text-xs font-medium uppercase tracking-wide text-zinc-500">{{ label }}</dt>
      <dd class="mt-1 break-words text-sm font-semibold leading-5 text-zinc-100">
        <slot />
      </dd>
    </div>
  </div>
</template>
