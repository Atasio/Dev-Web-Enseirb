<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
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
  <section class="page">
    <p class="eyebrow">Compte</p>
    <h1>Connexion</h1>

    <form class="auth-form" @submit.prevent="submit">
      <label>
        Adresse e-mail
        <input v-model="email" type="email" autocomplete="email" required />
      </label>
      <label>
        Mot de passe
        <input v-model="password" type="password" autocomplete="current-password" required minlength="6" />
      </label>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <button class="button primary" type="submit" :disabled="loading">
        {{ loading ? "Connexion..." : "Se connecter" }}
      </button>
      <span class="form-hint">Pas encore de compte ? <RouterLink to="/register">Créer un compte</RouterLink></span>
    </form>
  </section>
</template>
