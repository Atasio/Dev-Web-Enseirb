<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import MovieBackground from "../components/MovieBackground.vue";
import { getErrorMessage } from "../services/auth.service";
import { useAuthStore } from "../stores/auth.store";

const router = useRouter();
const auth = useAuthStore();
const route = useRoute();

const email = ref("");
const password = ref("");
const error = ref("");
const loading = ref(false);

async function submit() {
  error.value = "";
  loading.value = true;
  try {
    await auth.login(email.value, password.value);
    const redirect = route.query.redirect;
    await router.push(typeof redirect === "string" && redirect.startsWith("/") ? redirect : "/");
  } catch (err) {
    error.value = getErrorMessage(err);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section class="relative isolate flex min-h-[34rem] w-full flex-1 items-center justify-center overflow-hidden px-5 py-10 sm:px-8 sm:py-14">
    <MovieBackground />

    <div class="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-[#101014]/90 p-6 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-8">
      <header class="text-center">
        <p class="text-xs font-bold uppercase tracking-[0.24em] text-[#e50914]">Votre espace</p>
        <h1 class="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Connexion
        </h1>
        <p class="mt-2 text-sm text-zinc-400">
          Retrouvez vos films, vos séries et vos favoris.
        </p>
      </header>

      <form class="mt-7 grid gap-5" @submit.prevent="submit">
        <label class="grid gap-2 text-sm font-semibold text-zinc-200">
          Adresse e-mail
          <input
            v-model="email"
            class="w-full rounded-lg border border-zinc-700 bg-black/45 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 hover:border-zinc-600 focus:border-[#e50914] focus:ring-2 focus:ring-[#e50914]/25"
            type="email"
            autocomplete="email"
            placeholder="nom@exemple.fr"
            required
          />
        </label>
        <label class="grid gap-2 text-sm font-semibold text-zinc-200">
          Mot de passe
          <input
            v-model="password"
            class="w-full rounded-lg border border-zinc-700 bg-black/45 px-4 py-3 text-white outline-none transition placeholder:text-zinc-600 hover:border-zinc-600 focus:border-[#e50914] focus:ring-2 focus:ring-[#e50914]/25"
            type="password"
            autocomplete="current-password"
            placeholder="Votre mot de passe"
            required
            minlength="6"
          />
        </label>

        <p
          v-if="error"
          class="rounded-lg border border-red-900/70 bg-red-950/70 px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          {{ error }}
        </p>

        <button
          class="mt-1 rounded-lg bg-[#e50914] px-4 py-3 font-bold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#101014] disabled:cursor-wait disabled:opacity-60"
          type="submit"
          :disabled="loading"
        >
          {{ loading ? "Connexion..." : "Se connecter" }}
        </button>

        <p class="text-center text-sm text-zinc-400">
          Pas encore de compte ?
          <RouterLink class="font-semibold text-white underline decoration-[#e50914] underline-offset-4 transition hover:text-red-300" to="/register">
            Créer un compte
          </RouterLink>
        </p>
      </form>
    </div>
  </section>
</template>
