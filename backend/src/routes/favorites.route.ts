import { Router } from "express";
import { favoritesController } from "../controllers/favorites.controller.js";
import ValidationMiddleware from "../middlewares/ValdiationMiddleware.js";
import { favoritesSchema } from "../schemas/favorites.schema.js";

const router = Router();

router.get("/", favoritesController.getFavoritesController);
router.post(
  "/",
  ValidationMiddleware.validateBody(favoritesSchema.favoriteBodySchema),
  favoritesController.addFavoriteController,
);
router.patch(
  "/:type/:tmdbId",
  ValidationMiddleware.validateBody(favoritesSchema.favoriteUpdateSchema),
  favoritesController.updateFavoriteController,
);
router.delete("/:type/:tmdbId", favoritesController.removeFavoriteController);

export default router;
