<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { getErrorMessage } from "../services/auth.service";
import { useAuthStore } from "../stores/auth.store";

const router = useRouter();
const auth = useAuthStore();

const email = ref("");
const password = ref("");
const confirmPassword = ref("");
const error = ref("");
const loading = ref(false);

async function submit() {
  error.value = "";
  if (password.value !== confirmPassword.value) {
    error.value = "Les mots de passe ne correspondent pas.";
    return;
  }
  loading.value = true;
  try {
    await auth.register(email.value, password.value);
    await router.push({ name: "login" });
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
    <h1>Inscription</h1>

    <form class="auth-form" @submit.prevent="submit">
      <label>
        Adresse e-mail
        <input v-model="email" type="email" autocomplete="email" required />
      </label>
      <label>
        Mot de passe
        <input v-model="password" type="password" autocomplete="new-password" required minlength="6" />
      </label>
      <label>
        Confirmer le mot de passe
        <input v-model="confirmPassword" type="password" autocomplete="new-password" required minlength="6" />
      </label>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <button class="button primary" type="submit" :disabled="loading">
        {{ loading ? "Création..." : "Créer mon compte" }}
      </button>
      <span class="form-hint">Déjà un compte ? <RouterLink to="/login">Se connecter</RouterLink></span>
    </form>
  </section>
</template>
