import type { NextFunction, Request, Response } from "express";

import {
  getMovies,
  searchMovies,
  getMovieDetails
} from "../services/movies.service.js";

import {
  searchMoviesSchema,
  movieDetailsParamsSchema
} from "../schemas/movies.schema.js";

// Contrôleur de récupération des films populaires
export async function getMoviesController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const movies = await getMovies();

    res.status(200).json(movies);
  } catch (error) {
    next(error);
  }
}


// Contrôleur de validation et de recherche des films et des séries
export async function searchMoviesController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = searchMoviesSchema.safeParse(req.query);

    if (!result.success) {
      res.status(400).json({
        error: "Paramètres de recherche invalides.",
        details: result.error.issues
      });
      return;
    }

    const query = result.data.q;

    const movies = await searchMovies(query);

    res.status(200).json(movies);

  } catch (error) {
    next(error);
  }
}


// Contrôleur de récupération et de validation des détails
export async function getMovieDetailsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = movieDetailsParamsSchema.safeParse(req.params);

    if (!result.success) {
      res.status(400).json({
        error: "Paramètres de consultation invalides.",
        details: result.error.issues
      });
      return;
    }

    const type = result.data.type;
    const id = result.data.id;

    const movie = await getMovieDetails(type, id);

    res.status(200).json(movie);

  } catch (error) {
    next(error);
  }
}