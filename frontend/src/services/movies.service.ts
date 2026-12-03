import { api } from "./api";

export type MediaType = "movie" | "tv";

export interface MediaItem {
  id: number;
  title: string;
  type: MediaType;
  poster_path: string | null;
  backdrop_path?: string | null;
  vote_average: number;
  overview: string;
}

export interface MediaPerson {
  id: number;
  name: string;
}

export interface CastMember extends MediaPerson {
  character: string;
  profile_path: string | null;
}

export interface MediaTrailer {
  id: string;
  name: string;
  key: string;
  official: boolean;
  language: string | null;
}

export interface ProductionCompany {
  id: number;
  name: string;
  logo_path: string | null;
  origin_country: string;
}

export type MediaNetwork = ProductionCompany;

export interface MediaSeason {
  id: number;
  name: string;
  season_number: number;
  episode_count: number;
  air_date: string;
  overview: string;
  poster_path: string | null;
}

export interface MediaDetails extends MediaItem {
  original_title: string;
  backdrop_path: string | null;
  genres: {
    id: number;
    name: string;
  }[];
  release_date: string;
  runtime: number | null;
  number_of_seasons: number | null;
  number_of_episodes: number | null;
  status: string;
  original_language: string;
  vote_count: number;
  creators: MediaPerson[];
  cast: CastMember[];
  trailers: MediaTrailer[];
  recommendations: MediaItem[];
  production_countries: {
    code: string;
    name: string;
  }[];
  production_companies: ProductionCompany[];
  budget: number | null;
  revenue: number | null;
  networks: MediaNetwork[];
  seasons: MediaSeason[];
}

interface TmdbMovie {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  overview: string;
}

interface MoviesResponse {
  results: MediaItem[];
}

interface PopularMoviesResponse {
  results: TmdbMovie[];
}

// Récupère les films populaires depuis le backend
export async function getMovies(): Promise<MoviesResponse> {
  const response = await api.get<PopularMoviesResponse>("/movies");

  return {
    results: response.data.results.map((movie) => ({
      ...movie,
      type: "movie",
    })),
  };
}

// Recherche les films et les séries depuis le backend
export async function searchMovies(query: string): Promise<MoviesResponse> {
  const response = await api.get<MoviesResponse>("/movies/search", {
    params: {
      q: query,
    },
  });

  return response.data;
}

// Récupère les détails d'un film ou d'une série depuis le backend
export async function getMovieDetails(type: MediaType, id: number): Promise<MediaDetails> {
  const response = await api.get<MediaDetails>(`/movies/${type}/${id}`);

  return response.data;
}
