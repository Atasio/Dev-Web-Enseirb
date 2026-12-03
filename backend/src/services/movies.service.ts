import {
  tmdbPopularMoviesResponseSchema,
  tmdbSearchResponseSchema,
  tmdbMovieDetailsSchema,
  tmdbTvDetailsSchema
} from "../schemas/movies.schema.js";
import { getCachedValue, setCachedValue } from "../utils/cache.js";
import { logger } from "../utils/logger.js";


const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const MAX_CAST_MEMBERS = 12;
const MAX_POPULAR_MOVIES = 24;
const MAX_RECOMMENDATIONS = 12;
const MAX_TRAILERS = 3;

type MediaType = "movie" | "tv";
type PopularMoviesResponse = ReturnType<typeof tmdbPopularMoviesResponseSchema.parse>;

interface MediaPerson {
  id: number;
  name: string;
}

interface MediaDetailsResponse {
  id: number;
  type: MediaType;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  genres: { id: number; name: string }[];
  release_date: string;
  runtime: number | null;
  number_of_seasons: number | null;
  number_of_episodes: number | null;
  status: string;
  original_language: string;
  creators: MediaPerson[];
  cast: (MediaPerson & { character: string; profile_path: string | null })[];
  trailers: {
    id: string;
    name: string;
    key: string;
    official: boolean;
    language: string | null;
  }[];
  recommendations: {
    id: number;
    type: MediaType;
    title: string;
    poster_path: string | null;
    vote_average: number;
    overview: string;
  }[];
  production_countries: { code: string; name: string }[];
  production_companies: {
    id: number;
    name: string;
    logo_path: string | null;
    origin_country: string;
  }[];
  budget: number | null;
  revenue: number | null;
  networks: {
    id: number;
    name: string;
    logo_path: string | null;
    origin_country: string;
  }[];
  seasons: {
    id: number;
    name: string;
    season_number: number;
    episode_count: number;
    air_date: string;
    overview: string;
    poster_path: string | null;
  }[];
}

// Limite et uniformise le casting principal
function formatCast(cast: {
  id: number;
  name: string;
  character?: string | null;
  profile_path?: string | null;
}[]) {
  return cast.slice(0, MAX_CAST_MEMBERS).map((person) => ({
    id: person.id,
    name: person.name,
    character: person.character ?? "",
    profile_path: person.profile_path ?? null,
  }));
}

// Calcule la priorité linguistique d'une bande-annonce
function getTrailerPriority(language: string | null | undefined, originalLanguage: string) {
  if (language === "fr") {
    return 0;
  }

  if (language === originalLanguage) {
    return 1;
  }

  return language ? 3 : 2;
}

// Sélectionne les meilleures bandes-annonces YouTube
function formatTrailers(videos: {
  id: string;
  name: string;
  key: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string | null;
}[], originalLanguage: string) {
  const trailers = videos.filter(
    (video) => video.site === "YouTube" && video.type === "Trailer" && video.key,
  );
  const officialTrailers = trailers.filter((video) => video.official);
  const selectedTrailers = officialTrailers.length > 0 ? officialTrailers : trailers;

  return selectedTrailers
    .sort(
      (first, second) =>
        getTrailerPriority(first.iso_639_1, originalLanguage)
        - getTrailerPriority(second.iso_639_1, originalLanguage),
    )
    .slice(0, MAX_TRAILERS)
    .map((video) => ({
      id: video.id,
      name: video.name,
      key: video.key,
      official: video.official ?? false,
      language: video.iso_639_1 ?? null,
    }));
}

// Limite et uniformise les recommandations
function formatRecommendations(recommendations: {
  id: number;
  title?: string;
  name?: string;
  poster_path?: string | null;
  vote_average?: number;
  overview?: string;
}[], type: MediaType) {
  return recommendations
    .map((recommendation) => ({
      id: recommendation.id,
      type,
      title: recommendation.title ?? recommendation.name ?? "",
      poster_path: recommendation.poster_path ?? null,
      vote_average: recommendation.vote_average ?? 0,
      overview: recommendation.overview ?? "",
    }))
    .filter((recommendation) => recommendation.title)
    .slice(0, MAX_RECOMMENDATIONS);
}

// Récupère et valide une page de films populaires
async function fetchPopularMoviesPage(token: string, page: number): Promise<PopularMoviesResponse> {
  const url = new URL(`${TMDB_BASE_URL}/movie/popular`);

  url.searchParams.set("language", "fr-FR");
  url.searchParams.set("page", String(page));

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
      { err: error, event: "tmdb_request", operation: "popular", page },
      "TMDB request failed",
    );
    throw error;
  }

  if (!response.ok) {
    logger.warn(
      {
        event: "tmdb_response",
        operation: "popular",
        page,
        status: response.status,
        statusText: response.statusText,
      },
      "TMDB returned an error",
    );
    throw new Error(`Failed to fetch movies: ${response.status} ${response.statusText}`);
  }

  const rawData = await response.json();
  const validation = tmdbPopularMoviesResponseSchema.safeParse(rawData);

  if (!validation.success) {
    logger.error(
      { event: "tmdb_validation", operation: "popular", page },
      "TMDB response is invalid",
    );
    throw new Error("La réponse de TMDB est invalide.");
  }

  return validation.data;
}

// Récupération des films populaires
export async function getMovies() {
  const cacheKey = "popular";
  const cachedMovies = getCachedValue<PopularMoviesResponse>(cacheKey);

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

  const [firstPageResult, secondPageResult] = await Promise.allSettled([
    fetchPopularMoviesPage(token, 1),
    fetchPopularMoviesPage(token, 2),
  ]);

  if (firstPageResult.status === "rejected") {
    throw firstPageResult.reason;
  }

  if (secondPageResult.status === "rejected") {
    logger.warn(
      {
        err: secondPageResult.reason,
        event: "tmdb_partial_response",
        operation: "popular",
        page: 2,
      },
      "TMDB second popular page is unavailable",
    );

    return {
      ...firstPageResult.value,
      results: firstPageResult.value.results.slice(0, MAX_POPULAR_MOVIES),
    };
  }

  const movieIds = new Set<number>();
  const results = [...firstPageResult.value.results, ...secondPageResult.value.results]
    .filter((movie) => {
      if (movieIds.has(movie.id)) {
        return false;
      }

      movieIds.add(movie.id);
      return true;
    })
    .slice(0, MAX_POPULAR_MOVIES);

  const movies = {
    ...firstPageResult.value,
    results,
  };

  setCachedValue(cacheKey, movies);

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
export async function getMovieDetails(type: MediaType, id: number): Promise<MediaDetailsResponse> {
  const cacheKey = `details:${type}:${id}`;
  const cachedMovie = getCachedValue<MediaDetailsResponse>(cacheKey);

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
  url.searchParams.set("append_to_response", "credits,videos,recommendations");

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
    const originalLanguage = data.original_language ?? "";
    const creators = (data.credits?.crew ?? [])
      .filter((person) => person.job === "Director")
      .filter(
        (person, index, people) =>
          people.findIndex((candidate) => candidate.id === person.id) === index,
      )
      .map((person) => ({ id: person.id, name: person.name }));

    const movie: MediaDetailsResponse = {
      id: data.id,
      type: type,
      title: data.title,
      original_title: data.original_title ?? data.title,
      overview: data.overview,
      poster_path: data.poster_path,
      backdrop_path: data.backdrop_path,
      vote_average: data.vote_average,
      vote_count: data.vote_count ?? 0,
      genres: data.genres,
      release_date: data.release_date,
      runtime: data.runtime,
      number_of_seasons: null,
      number_of_episodes: null,
      status: data.status ?? "",
      original_language: originalLanguage,
      creators,
      cast: formatCast(data.credits?.cast ?? []),
      trailers: formatTrailers(data.videos?.results ?? [], originalLanguage),
      recommendations: formatRecommendations(data.recommendations?.results ?? [], type),
      production_countries: (data.production_countries ?? []).map((country) => ({
        code: country.iso_3166_1,
        name: country.name,
      })),
      production_companies: (data.production_companies ?? []).map((company) => ({
        id: company.id,
        name: company.name,
        logo_path: company.logo_path ?? null,
        origin_country: company.origin_country ?? "",
      })),
      budget: data.budget && data.budget > 0 ? data.budget : null,
      revenue: data.revenue && data.revenue > 0 ? data.revenue : null,
      networks: [],
      seasons: [],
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
  const originalLanguage = data.original_language ?? "";

  const movie: MediaDetailsResponse = {
    id: data.id,
    type: type,
    title: data.name,
    original_title: data.original_name ?? data.name,
    overview: data.overview,
    poster_path: data.poster_path,
    backdrop_path: data.backdrop_path,
    vote_average: data.vote_average,
    vote_count: data.vote_count ?? 0,
    genres: data.genres,
    release_date: data.first_air_date,
    runtime: data.episode_run_time?.[0] ?? null,
    number_of_seasons: data.number_of_seasons ?? null,
    number_of_episodes: data.number_of_episodes ?? null,
    status: data.status ?? "",
    original_language: originalLanguage,
    creators: (data.created_by ?? []).map((person) => ({
      id: person.id,
      name: person.name,
    })),
    cast: formatCast(data.credits?.cast ?? []),
    trailers: formatTrailers(data.videos?.results ?? [], originalLanguage),
    recommendations: formatRecommendations(data.recommendations?.results ?? [], type),
    production_countries: (data.production_countries ?? []).map((country) => ({
      code: country.iso_3166_1,
      name: country.name,
    })),
    production_companies: (data.production_companies ?? []).map((company) => ({
      id: company.id,
      name: company.name,
      logo_path: company.logo_path ?? null,
      origin_country: company.origin_country ?? "",
    })),
    budget: null,
    revenue: null,
    networks: (data.networks ?? []).map((network) => ({
      id: network.id,
      name: network.name,
      logo_path: network.logo_path ?? null,
      origin_country: network.origin_country ?? "",
    })),
    seasons: (data.seasons ?? []).map((season) => ({
      id: season.id,
      name: season.name,
      season_number: season.season_number,
      episode_count: season.episode_count,
      air_date: season.air_date ?? "",
      overview: season.overview ?? "",
      poster_path: season.poster_path ?? null,
    })),
  };

  setCachedValue(cacheKey, movie);

  return movie;
}
