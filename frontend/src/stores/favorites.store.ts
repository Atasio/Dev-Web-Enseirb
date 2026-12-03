import { defineStore } from "pinia";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
  updateFavorite,
} from "../services/favorites.service";
import type { FavoriteChanges, FavoriteItem } from "../services/favorites.service";
import type { MediaItem, MediaType } from "../services/movies.service";
import { useAuthStore } from "./auth.store";

// Crée la clé unique d’une œuvre
function getMediaKey(type: MediaType, id: number) {
  return `${type}-${id}`;
}

export const useFavoritesStore = defineStore("favorites", {
  state: () => ({
    favorites: [] as FavoriteItem[],
    loading: false,
    loaded: false,
    error: "",
    pendingKeys: [] as string[],
    sessionKey: useAuthStore().userId as number | null,
  }),

  getters: {
    isFavorite: (state) => (type: MediaType, id: number) =>
      state.favorites.some((media) => media.type === type && media.id === id),
    isPending: (state) => (type: MediaType, id: number) =>
      state.pendingKeys.includes(getMediaKey(type, id)),
  },

  actions: {
    // Réinitialise les favoris au changement de session
    syncSession() {
      const currentSession = useAuthStore().userId;

      if (this.sessionKey !== currentSession) {
        this.reset();
      }
    },

    // Charge les favoris une seule fois
    async fetchFavorites(force = false) {
      this.syncSession();

      if (!useAuthStore().isLoggedIn || this.loading || (this.loaded && !force)) {
        return;
      }

      this.loading = true;
      this.error = "";

      try {
        this.favorites = await getFavorites();
        this.loaded = true;
      } catch (error) {
        this.error = "Impossible de récupérer vos favoris.";
        throw error;
      } finally {
        this.loading = false;
      }
    },

    // Ajoute une œuvre sans autoriser les doubles clics
    async add(media: MediaItem) {
      this.syncSession();
      const key = getMediaKey(media.type, media.id);

      if (this.pendingKeys.includes(key) || this.isFavorite(media.type, media.id)) {
        return;
      }

      this.pendingKeys.push(key);
      this.error = "";

      try {
        const favorite = await addFavorite(media.type, media.id);
        this.favorites.unshift(favorite);
      } catch (error) {
        this.error = "Impossible d’ajouter cette œuvre aux favoris.";
        throw error;
      } finally {
        this.pendingKeys = this.pendingKeys.filter((item) => item !== key);
      }
    },

    // Modifie la note et/ou le commentaire d’un favori
    async update(media: MediaItem, changes: FavoriteChanges) {
      this.syncSession();
      const key = getMediaKey(media.type, media.id);

      if (this.pendingKeys.includes(key) || !this.isFavorite(media.type, media.id)) {
        return;
      }

      this.pendingKeys.push(key);

      try {
        const updated = await updateFavorite(media.type, media.id, changes);
        const index = this.favorites.findIndex(
          (favorite) => favorite.type === media.type && favorite.id === media.id,
        );

        if (index !== -1) {
          this.favorites[index] = updated;
        }
      } finally {
        this.pendingKeys = this.pendingKeys.filter((item) => item !== key);
      }
    },

    // Supprime une œuvre sans autoriser les doubles clics
    async remove(media: MediaItem) {
      this.syncSession();
      const key = getMediaKey(media.type, media.id);

      if (this.pendingKeys.includes(key) || !this.isFavorite(media.type, media.id)) {
        return;
      }

      this.pendingKeys.push(key);
      this.error = "";

      try {
        await removeFavorite(media.type, media.id);
        this.favorites = this.favorites.filter(
          (favorite) => favorite.type !== media.type || favorite.id !== media.id,
        );
      } catch (error) {
        this.error = "Impossible de supprimer cette œuvre des favoris.";
        throw error;
      } finally {
        this.pendingKeys = this.pendingKeys.filter((item) => item !== key);
      }
    },

    // Vide l’état local des favoris
    reset() {
      this.favorites = [];
      this.loading = false;
      this.loaded = false;
      this.error = "";
      this.pendingKeys = [];
      this.sessionKey = useAuthStore().userId;
    },
  },
});
