import { createRouter, createWebHistory } from "vue-router";
import { tokenStorage } from "../services/token";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", name: "home", component: () => import("../pages/HomePage.vue") },
    { path: "/login", name: "login", component: () => import("../pages/LoginPage.vue") },
    { path: "/register", name: "register", component: () => import("../pages/RegisterPage.vue") },
    { path: "/search", name: "search", component: () => import("../pages/SearchPage.vue") },
    { path: "/movies/:id", name: "movie-details", component: () => import("../pages/MovieDetailsPage.vue") },
    { path: "/favorites", name: "favorites", meta: { requiresAuth: true }, component: () => import("../pages/FavoritesPage.vue") },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});

// Seules les routes marquées requiresAuth (favoris) exigent une session
router.beforeEach((to) => {
  if (to.meta.requiresAuth && !tokenStorage.hasSession()) {
    return { name: "login", query: { redirect: to.fullPath } };
  }
});

export default router;
