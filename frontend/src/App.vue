<script setup lang="ts">
import { RouterLink, RouterView, useRouter } from "vue-router";
import { logout } from "./services/auth.service";
import { isLoggedIn } from "./services/token";

const router = useRouter();

async function handleLogout() {
  await logout();
  await router.push({ name: "login" });
}
</script>

<template>
  <div class="app-shell">
    <header class="navbar">
      <RouterLink class="brand" to="/">SeenFlix</RouterLink>
      <nav aria-label="Navigation principale">
        <RouterLink to="/search">Recherche</RouterLink>
        <RouterLink to="/favorites">Favoris</RouterLink>
        <button v-if="isLoggedIn" class="nav-button" type="button" @click="handleLogout">Déconnexion</button>
        <RouterLink v-else to="/login">Connexion</RouterLink>
      </nav>
    </header>

    <main>
      <RouterView />
    </main>

    <footer>Projet web SeenFlix</footer>
  </div>
</template>
