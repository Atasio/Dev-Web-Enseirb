import type { Request, Response } from "express";
import { favoritesSchema } from "../schemas/favorites.schema.js";
import { favoritesService } from "../services/favorites.service.js";

// Retourne les favoris de l’utilisateur connecté
async function getFavoritesController(_req: Request, res: Response) {
  const favorites = await favoritesService.getFavorites(res.locals.userId);
  res.status(200).json({ results: favorites });
}

// Ajoute un favori pour l’utilisateur connecté
async function addFavoriteController(req: Request, res: Response) {
  const favorite = await favoritesService.addFavorite(res.locals.userId, req.body);
  res.status(201).json({ favorite });``
}

// Modifie la note et/ou le commentaire d'un favori
async function updateFavoriteController(req: Request, res: Response) {
  const params = favoritesSchema.favoriteParamsSchema.parse(req.params);
  const favorite = await favoritesService.updateFavorite(res.locals.userId, params, req.body);
  res.status(200).json({ favorite });
}

// Supprime un favori pour l’utilisateur connecté
async function removeFavoriteController(req: Request, res: Response) {
  const params = favoritesSchema.favoriteParamsSchema.parse(req.params);
  await favoritesService.removeFavorite(res.locals.userId, params);
  res.status(204).send();
}

export const favoritesController = {
  getFavoritesController,
  addFavoriteController,
  updateFavoriteController,
  removeFavoriteController,
};
