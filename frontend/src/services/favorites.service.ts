import { api } from "./api";
import type { MediaItem, MediaType } from "./movies.service";

interface FavoritesResponse {
  results: MediaItem[];
}

interface FavoriteResponse {
  favorite: MediaItem;
}

// Récupère les favoris de l’utilisateur connecté
export async function getFavorites() {
  const response = await api.get<FavoritesResponse>("/me/favorites");
  return response.data.results;
}

// Ajoute une œuvre aux favoris
export async function addFavorite(type: MediaType, tmdbId: number) {
  const response = await api.post<FavoriteResponse>("/me/favorites", {
    type,
    tmdbId,
  });

  return response.data.favorite;
}

// Supprime une œuvre des favoris
export async function removeFavorite(type: MediaType, tmdbId: number) {
  await api.delete(`/me/favorites/${type}/${tmdbId}`);
}
