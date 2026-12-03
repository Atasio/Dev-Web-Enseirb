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

// Schéma de validation des films populaires TMDB
export const tmdbPopularMoviesResponseSchema = z.object({
  page: z.number().int().positive(),
  results: z.array(
    baseMovieSchema.extend({
      title: z.string(),
      backdrop_path: z.string().nullable(),
      vote_count: z.number().int().nonnegative().optional()
    })
  ),
  total_pages: z.number().int().nonnegative(),
  total_results: z.number().int().nonnegative()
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
  original_language: z.string().optional(),
  status: z.string().nullable().optional(),
  vote_count: z.number().int().nonnegative().optional(),
  genres: z.array(
    z.object({
      id: z.number(),
      name: z.string()
    })
  ),
  production_countries: z.array(
    z.object({
      iso_3166_1: z.string(),
      name: z.string()
    })
  ).nullish(),
  production_companies: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      logo_path: z.string().nullable().optional(),
      origin_country: z.string().optional()
    })
  ).nullish(),
  credits: z.object({
    cast: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        character: z.string().nullable().optional(),
        profile_path: z.string().nullable().optional()
      })
    ).optional(),
    crew: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        job: z.string().optional()
      })
    ).optional()
  }).nullish(),
  videos: z.object({
    results: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        key: z.string(),
        site: z.string(),
        type: z.string(),
        official: z.boolean().optional(),
        iso_639_1: z.string().nullable().optional()
      })
    ).optional()
  }).nullish(),
  recommendations: z.object({
    results: z.array(
      z.object({
        id: z.number().int().positive(),
        title: z.string().optional(),
        name: z.string().optional(),
        poster_path: z.string().nullable().optional(),
        vote_average: z.number().optional(),
        overview: z.string().optional()
      })
    ).optional()
  }).nullish()
});

// Schéma de validation des détails d'un film TMDB
export const tmdbMovieDetailsSchema = baseMediaDetailsSchema.extend({
  title: z.string(),
  original_title: z.string().optional(),
  release_date: z.string(),
  runtime: z.number().nullable(),
  budget: z.number().nonnegative().nullish(),
  revenue: z.number().nonnegative().nullish()
});

// Schéma de validation des détails d'une série TMDB
export const tmdbTvDetailsSchema = baseMediaDetailsSchema.extend({
  name: z.string(),
  original_name: z.string().optional(),
  first_air_date: z.string(),
  episode_run_time: z.array(z.number()).nullish(),
  number_of_seasons: z.number().nullish(),
  number_of_episodes: z.number().nullish(),
  created_by: z.array(
    z.object({
      id: z.number(),
      name: z.string()
    })
  ).nullish(),
  networks: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      logo_path: z.string().nullable().optional(),
      origin_country: z.string().optional()
    })
  ).nullish(),
  seasons: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      season_number: z.number(),
      episode_count: z.number().nonnegative(),
      air_date: z.string().nullable().optional(),
      overview: z.string().optional(),
      poster_path: z.string().nullable().optional()
    })
  ).nullish()
});
