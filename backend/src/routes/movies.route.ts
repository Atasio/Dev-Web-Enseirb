import { Router } from "express";
import {
  getMoviesController,
  searchMoviesController,
  getMovieDetailsController
} from "../controllers/movies.controller.js";

const router = Router();

// Route de récupération des films populaires
router.get("/", getMoviesController);

// Route de recherche des films et des séries
router.get("/search", searchMoviesController);

// Route de récupération des détails d'un film ou d'une série
router.get("/:type/:id", getMovieDetailsController);

export default router;