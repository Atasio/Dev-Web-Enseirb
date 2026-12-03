import assert from "node:assert/strict";
import { afterAll, afterEach, beforeAll, test, vi } from "vitest";

import {
  CACHE_MAX_ENTRIES,
  CACHE_TTL,
  cache,
} from "../src/utils/cache.js";
import {
  getMovieDetails,
  getMovies,
  searchMovies,
} from "../src/services/movies.service.js";
import { logger } from "../src/utils/logger.js";

const originalFetch = globalThis.fetch;
const originalToken = process.env.TMDB_API_KEY;

// Crée une réponse JSON simulée
function createJsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// Crée une réponse de recherche valide
function createSearchResponse() {
  return {
    page: 1,
    results: [
      {
        id: 1,
        media_type: "movie",
        title: "Batman",
        poster_path: "/batman.jpg",
        vote_average: 8,
        overview: "Un film Batman",
      },
    ],
    total_pages: 1,
    total_results: 1,
  };
}

// Crée une page de films populaires valide
function createPopularResponse(page: number, ids: number[]) {
  return {
    page,
    results: ids.map((id) => ({
      id,
      title: `Film ${id}`,
      poster_path: `/poster-${id}.jpg`,
      backdrop_path: `/backdrop-${id}.jpg`,
      vote_average: 7,
      vote_count: 100,
      overview: `Synopsis ${id}`,
    })),
    total_pages: 2,
    total_results: 40,
  };
}

// Crée une réponse de détails valide
function createMovieDetailsResponse() {
  return {
    id: 157336,
    title: "Interstellar",
    overview: "Un voyage spatial",
    poster_path: "/interstellar.jpg",
    backdrop_path: "/space.jpg",
    vote_average: 8.5,
    genres: [{ id: 18, name: "Drame" }],
    release_date: "2014-11-05",
    runtime: 169,
  };
}

beforeAll(() => {
  process.env.TMDB_API_KEY = "test-token";
});

afterEach(() => {
  cache.clear();
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

afterAll(() => {
  if (originalToken === undefined) {
    delete process.env.TMDB_API_KEY;
  } else {
    process.env.TMDB_API_KEY = originalToken;
  }
});

test("configure la capacité et le TTL demandés", async () => {
  assert.equal(cache.max, CACHE_MAX_ENTRIES);
  assert.equal(cache.ttl, CACHE_TTL);

  cache.set("temporary", { value: true }, { ttl: 20 });
  await new Promise((resolve) => setTimeout(resolve, 40));

  assert.equal(cache.get("temporary"), undefined);
});

test("évince l'entrée la moins récemment utilisée", () => {
  for (let index = 0; index < CACHE_MAX_ENTRIES; index += 1) {
    cache.set(`entry:${index}`, { index });
  }

  cache.get("entry:0");
  cache.set(`entry:${CACHE_MAX_ENTRIES}`, { index: CACHE_MAX_ENTRIES });

  assert.equal(cache.has("entry:0"), true);
  assert.equal(cache.has("entry:1"), false);
});

test("met en cache le catalogue avec un MISS puis un HIT", async () => {
  let fetchCount = 0;
  const requestedPages: string[] = [];
  const infoLog = vi.spyOn(logger, "info").mockImplementation(() => undefined);

  globalThis.fetch = async (input) => {
    fetchCount += 1;
    const page = new URL(input.toString()).searchParams.get("page") ?? "1";
    requestedPages.push(page);

    return createJsonResponse(
      page === "1"
        ? createPopularResponse(1, Array.from({ length: 20 }, (_, index) => index + 1))
        : createPopularResponse(2, Array.from({ length: 20 }, (_, index) => index + 18)),
    );
  };

  const firstResult = await getMovies();
  const secondResult = await getMovies();

  assert.equal(fetchCount, 2);
  assert.deepEqual(requestedPages.sort(), ["1", "2"]);
  assert.equal(firstResult.results.length, 24);
  assert.deepEqual(
    firstResult.results.map((movie) => movie.id),
    Array.from({ length: 24 }, (_, index) => index + 1),
  );
  assert.deepEqual(secondResult, firstResult);
  assert.equal(cache.has("popular"), true);
  assert.deepEqual(
    infoLog.mock.calls.map((call) => call[0]),
    [
      { event: "cache", cacheStatus: "MISS", cacheKey: "popular" },
      { event: "cache", cacheStatus: "HIT", cacheKey: "popular" },
    ],
  );
});

test("conserve la première page sans mettre la réponse partielle en cache", async () => {
  let fetchCount = 0;
  const warnLog = vi.spyOn(logger, "warn").mockImplementation(() => undefined);

  globalThis.fetch = async (input) => {
    fetchCount += 1;
    const page = new URL(input.toString()).searchParams.get("page");

    return page === "1"
      ? createJsonResponse(createPopularResponse(1, Array.from({ length: 20 }, (_, index) => index + 1)))
      : createJsonResponse({ error: "TMDB indisponible" }, 503);
  };

  const firstResult = await getMovies();
  const secondResult = await getMovies();

  assert.equal(firstResult.results.length, 20);
  assert.deepEqual(secondResult, firstResult);
  assert.equal(fetchCount, 4);
  assert.equal(cache.has("popular"), false);
  assert.equal(
    warnLog.mock.calls.filter(
      (call) => (call[0] as { event?: string }).event === "tmdb_partial_response",
    ).length,
    2,
  );
});

test("normalise la clé de recherche", async () => {
  let fetchCount = 0;

  globalThis.fetch = async () => {
    fetchCount += 1;
    return createJsonResponse(createSearchResponse());
  };

  const firstResult = await searchMovies(" Batman ");
  const secondResult = await searchMovies("batman");

  assert.equal(fetchCount, 1);
  assert.deepEqual(secondResult, firstResult);
  assert.equal(cache.has("search:batman"), true);
});

test("met en cache les détails utilisés par les favoris", async () => {
  let fetchCount = 0;

  globalThis.fetch = async () => {
    fetchCount += 1;
    return createJsonResponse(createMovieDetailsResponse());
  };

  const firstResult = await getMovieDetails("movie", 157336);
  const secondResult = await getMovieDetails("movie", 157336);

  assert.equal(fetchCount, 1);
  assert.deepEqual(secondResult, firstResult);
  assert.deepEqual(firstResult.cast, []);
  assert.deepEqual(firstResult.trailers, []);
  assert.deepEqual(firstResult.recommendations, []);
  assert.equal(cache.has("details:movie:157336"), true);
});

test("ne met pas les erreurs HTTP en cache", async () => {
  let fetchCount = 0;
  const warnLog = vi.spyOn(logger, "warn").mockImplementation(() => undefined);

  globalThis.fetch = async (input) => {
    fetchCount += 1;
    const page = new URL(input.toString()).searchParams.get("page");

    return page === "1"
      ? createJsonResponse({ error: "TMDB indisponible" }, 503)
      : createJsonResponse(createPopularResponse(2, [21, 22]));
  };

  await assert.rejects(getMovies(), /Failed to fetch movies/);
  await assert.rejects(getMovies(), /Failed to fetch movies/);

  assert.equal(fetchCount, 4);
  assert.equal(cache.has("popular"), false);
  assert.equal(warnLog.mock.calls.length, 2);
  assert.equal((warnLog.mock.calls[0]?.[0] as { status?: number }).status, 503);
  assert.equal((warnLog.mock.calls[0]?.[0] as { page?: number }).page, 1);
});

test("ne met pas les réponses invalides en cache", async () => {
  let fetchCount = 0;
  const errorLog = vi.spyOn(logger, "error").mockImplementation(() => undefined);

  globalThis.fetch = async () => {
    fetchCount += 1;
    return createJsonResponse({ invalid: true });
  };

  await assert.rejects(searchMovies("invalid"), /TMDB est invalide/);
  await assert.rejects(searchMovies("invalid"), /TMDB est invalide/);

  assert.equal(fetchCount, 2);
  assert.equal(cache.has("search:invalid"), false);
  assert.equal(errorLog.mock.calls.length, 2);
  assert.equal((errorLog.mock.calls[0]?.[0] as { operation?: string }).operation, "search");
});
