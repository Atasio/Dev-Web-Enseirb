import {
  tmdbSearchResponseSchema,
  tmdbMovieDetailsSchema,
  tmdbTvDetailsSchema
} from "../schemas/movies.schema.js";
import { getCachedValue, setCachedValue } from "../utils/cache.js";
import { logger } from "../utils/logger.js";


const TMDB_BASE_URL = "https://api.themoviedb.org/3";

// Récupération des films populaires
export async function getMovies() {
  const cacheKey = "popular";
  const cachedMovies = getCachedValue<Awaited<ReturnType<Response["json"]>>>(cacheKey);

  if (cachedMovies !== undefined) {
    logger.info({ event: "cache", cacheStatus: "HIT", cacheKey }, "Cache HIT");
    return cachedMovies;
  }

  logger.info({ event: "cache", cacheStatus: "MISS", cacheKey }, "Cache MISS");
  const token = process.env.TMDB_API_KEY;

  if (!token) {
    logger.error({ event: "tmdb_config", operation: "popular" }, "TMDB API key is missing");
    throw new Error("La variable d'environnement TMDB_API_KEY est manquante.");
  }

  let response: Response;

  try {
    response = await fetch(`${TMDB_BASE_URL}/movie/popular?language=fr-FR`, {
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
      },
    });
  } catch (error) {
    logger.error({ err: error, event: "tmdb_request", operation: "popular" }, "TMDB request failed");
    throw error;
  }

  if (!response.ok) {
    logger.warn(
      {
        event: "tmdb_response",
        operation: "popular",
        status: response.status,
        statusText: response.statusText,
      },
      "TMDB returned an error",
    );
    throw new Error(`Failed to fetch movies: ${response.status} ${response.statusText}`);
  }

  const movies = await response.json();

  if (movies !== null && typeof movies === "object") {
    setCachedValue(cacheKey, movies);
  } else {
    logger.error({ event: "tmdb_validation", operation: "popular" }, "TMDB response is invalid");
  }

  return movies;
}


// Recherche, validation et uniformisation des films et des séries
export async function searchMovies(query: string) {
  const cacheKey = `search:${query.trim().toLowerCase()}`;
  const cachedMovies = getCachedValue<{
    page: number;
    results: {
      id: number;
      title: string;
      type: "movie" | "tv";
      poster_path: string | null;
      vote_average: number;
      overview: string;
    }[];
    total_pages: number;
    total_results: number;
  }>(cacheKey);

  if (cachedMovies !== undefined) {
    logger.info({ event: "cache", cacheStatus: "HIT", cacheKey }, "Cache HIT");
    return cachedMovies;
  }

  logger.info({ event: "cache", cacheStatus: "MISS", cacheKey }, "Cache MISS");
  const token = process.env.TMDB_API_KEY;

  if (!token) {
    logger.error({ event: "tmdb_config", operation: "search" }, "TMDB API key is missing");
    throw new Error("La variable d'environnement TMDB_API_KEY est manquante.");
  }

  const url = new URL(`${TMDB_BASE_URL}/search/multi`);

  url.searchParams.set("query", query);
  url.searchParams.set("language", "fr-FR");

  let response: Response;

  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
      },
    });
  } catch (error) {
    logger.error({ err: error, event: "tmdb_request", operation: "search" }, "TMDB request failed");
    throw error;
  }

  if (!response.ok) {
    logger.warn(
      {
        event: "tmdb_response",
        operation: "search",
        status: response.status,
        statusText: response.statusText,
      },
      "TMDB returned an error",
    );
    throw new Error(`Failed to search movies: ${response.status} ${response.statusText}`);
  }

  const rawData = await response.json();

  const validation = tmdbSearchResponseSchema.safeParse(rawData);

  if (!validation.success) {
    logger.error({ event: "tmdb_validation", operation: "search" }, "TMDB response is invalid");
    throw new Error("La réponse de TMDB est invalide.");
  }

  const data = validation.data;

  const filteredResults = data.results.filter(
    (item) => item.media_type === "movie" || item.media_type === "tv"
  );

  const results = filteredResults.map((item) => ({
    id: item.id,
    title: item.media_type === "movie" ? item.title : item.name,
    type: item.media_type,
    poster_path: item.poster_path,
    vote_average: item.vote_average,
    overview: item.overview
  }));

  const movies = {
    page: data.page,
    results: results,
    total_pages: data.total_pages,
    total_results: data.total_results
  };

  setCachedValue(cacheKey, movies);

  return movies;
}

// Récupération, validation et uniformisation des détails d'un film ou d'une série
export async function getMovieDetails(type: "movie" | "tv", id: number) {
  const cacheKey = `details:${type}:${id}`;
  const cachedMovie = getCachedValue<{
    id: number;
    type: "movie" | "tv";
    title: string;
    overview: string;
    poster_path: string | null;
    backdrop_path: string | null;
    vote_average: number;
    genres: { id: number; name: string }[];
    release_date: string;
    runtime: number | null;
    number_of_seasons: number | null;
    number_of_episodes: number | null;
  }>(cacheKey);

  if (cachedMovie !== undefined) {
    logger.info({ event: "cache", cacheStatus: "HIT", cacheKey }, "Cache HIT");
    return cachedMovie;
  }

  logger.info({ event: "cache", cacheStatus: "MISS", cacheKey }, "Cache MISS");
  const token = process.env.TMDB_API_KEY;

  if (!token) {
    logger.error({ event: "tmdb_config", operation: "details", mediaType: type, tmdbId: id }, "TMDB API key is missing");
    throw new Error("La variable d'environnement TMDB_API_KEY est manquante.");
  }

  const url = new URL(`${TMDB_BASE_URL}/${type}/${id}`);

  url.searchParams.set("language", "fr-FR");

  let response: Response;

  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
      },
    });
  } catch (error) {
    logger.error(
      { err: error, event: "tmdb_request", operation: "details", mediaType: type, tmdbId: id },
      "TMDB request failed",
    );
    throw error;
  }

  if (!response.ok) {
    logger.warn(
      {
        event: "tmdb_response",
        operation: "details",
        mediaType: type,
        tmdbId: id,
        status: response.status,
        statusText: response.statusText,
      },
      "TMDB returned an error",
    );
    throw new Error(`Failed to fetch movie details: ${response.statusText}`);
  }

  const rawData = await response.json();

  if (type === "movie") {
    const validation = tmdbMovieDetailsSchema.safeParse(rawData);

    if (!validation.success) {
      logger.error(
        { event: "tmdb_validation", operation: "details", mediaType: type, tmdbId: id },
        "TMDB response is invalid",
      );
      throw new Error("La réponse de TMDB est invalide.");
    }

    const data = validation.data;

    const movie = {
      id: data.id,
      type: type,
      title: data.title,
      overview: data.overview,
      poster_path: data.poster_path,
      backdrop_path: data.backdrop_path,
      vote_average: data.vote_average,
      genres: data.genres,
      release_date: data.release_date,
      runtime: data.runtime,
      number_of_seasons: null,
      number_of_episodes: null
    };

    setCachedValue(cacheKey, movie);

    return movie;
  }

  const validation = tmdbTvDetailsSchema.safeParse(rawData);

  if (!validation.success) {
    logger.error(
      { event: "tmdb_validation", operation: "details", mediaType: type, tmdbId: id },
      "TMDB response is invalid",
    );
    throw new Error("La réponse de TMDB est invalide.");
  }

  const data = validation.data;

  const movie = {
    id: data.id,
    type: type,
    title: data.name,
    overview: data.overview,
    poster_path: data.poster_path,
    backdrop_path: data.backdrop_path,
    vote_average: data.vote_average,
    genres: data.genres,
    release_date: data.first_air_date,
    runtime: data.episode_run_time[0] ?? null,
    number_of_seasons: data.number_of_seasons,
    number_of_episodes: data.number_of_episodes
  };

  setCachedValue(cacheKey, movie);

  return movie;
}
