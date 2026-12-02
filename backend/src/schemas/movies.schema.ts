import { z } from "zod";

// Schéma de validation des paramètres de recherche
export const searchMoviesSchema = z.object({
  q: z.string().trim().min(1, "La recherche ne peut pas être vide.")
});

// Schéma des informations communes aux films et aux séries
const baseMovieSchema = z.object({
  id: z.number().int().positive(),
  poster_path: z.string().nullable(),
  vote_average: z.number(),
  overview: z.string()
});

// Schéma de validation d'un film TMDB
const tmdbMovieSchema = baseMovieSchema.extend({
  media_type: z.literal("movie"),
  title: z.string()
});

// Schéma de validation d'une série TMDB
const tmdbTvSchema = baseMovieSchema.extend({
  media_type: z.literal("tv"),
  name: z.string()
});

// Schéma de validation d'une personne TMDB
const tmdbPersonSchema = z.object({
  media_type: z.literal("person")
});

// Schéma des différents types de résultats TMDB
const tmdbItemSchema = z.discriminatedUnion("media_type", [
  tmdbMovieSchema,
  tmdbTvSchema,
  tmdbPersonSchema
]);

// Schéma de validation de la réponse complète de TMDB
export const tmdbSearchResponseSchema = z.object({
  page: z.number().int().positive(),
  results: z.array(tmdbItemSchema),
  total_pages: z.number().int().nonnegative(),
  total_results: z.number().int().nonnegative()
});

// Schéma de validation des paramètres des détails
export const movieDetailsParamsSchema = z.object({
  type: z.enum(["movie", "tv"]),
  id: z.coerce.number().int().positive()
});

// Schéma des détails communs aux films et aux séries
const baseMediaDetailsSchema = baseMovieSchema.extend({
  backdrop_path: z.string().nullable(),
  genres: z.array(
    z.object({
      id: z.number(),
      name: z.string()
    })
  )
});

// Schéma de validation des détails d'un film TMDB
export const tmdbMovieDetailsSchema = baseMediaDetailsSchema.extend({
  title: z.string(),
  release_date: z.string(),
  runtime: z.number().nullable()
});

// Schéma de validation des détails d'une série TMDB
export const tmdbTvDetailsSchema = baseMediaDetailsSchema.extend({
  name: z.string(),
  first_air_date: z.string(),
  episode_run_time: z.array(z.number()),
  number_of_seasons: z.number(),
  number_of_episodes: z.number()
});