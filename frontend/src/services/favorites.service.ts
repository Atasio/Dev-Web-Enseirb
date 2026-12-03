import { api } from "./api";
import type { MediaItem, MediaType } from "./movies.service";

// Une œuvre en favori, avec la note (1 à 5) et le commentaire de l’utilisateur
export interface FavoriteItem extends MediaItem {
  rating: number | null;
  comment: string | null;
  added_at: string;
}

export interface FavoriteChanges {
  rating?: number | null;
  comment?: string | null;
}

interface FavoritesResponse {
  results: FavoriteItem[];
}

interface FavoriteResponse {
  favorite: FavoriteItem;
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

// Modifie la note et/ou le commentaire d’un favori
export async function updateFavorite(type: MediaType, tmdbId: number, changes: FavoriteChanges) {
  const response = await api.patch<FavoriteResponse>(`/me/favorites/${type}/${tmdbId}`, changes);

  return response.data.favorite;
}

// Supprime une œuvre des favoris
export async function removeFavorite(type: MediaType, tmdbId: number) {
  await api.delete(`/me/favorites/${type}/${tmdbId}`);
}
