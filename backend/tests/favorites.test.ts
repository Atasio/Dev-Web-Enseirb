import assert from "node:assert/strict";
import { createServer } from "node:http";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, test } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/db.js";
import { favoritesService } from "../src/services/favorites.service.js";

const originalFetch = globalThis.fetch;

globalThis.fetch = async (input) => {
  const url = new URL(input.toString());
  const id = Number(url.pathname.split("/").at(-1));
  const isTv = url.pathname.includes("/tv/");
  const body = isTv
    ? {
        id,
        name: `Série ${id}`,
        poster_path: `/tv-${id}.jpg`,
        backdrop_path: null,
        vote_average: 8.5,
        overview: `Synopsis série ${id}`,
        genres: [],
        first_air_date: "2026-01-02",
        episode_run_time: [45],
        number_of_seasons: 2,
        number_of_episodes: 16,
      }
    : {
        id,
        title: `Film ${id}`,
        poster_path: `/movie-${id}.jpg`,
        backdrop_path: null,
        vote_average: 8.1,
        overview: `Synopsis film ${id}`,
        genres: [],
        release_date: "2026-01-01",
        runtime: 120,
      };

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const httpServer = createServer(app);
let baseUrl = "";
let firstUserId = 0;
let secondUserId = 0;

beforeAll(async () => {
  const [firstUser, secondUser] = await Promise.all([
    prisma.user.create({
      data: { email: "first@example.org", passwordHash: "test" },
    }),
    prisma.user.create({
      data: { email: "second@example.org", passwordHash: "test" },
    }),
  ]);

  firstUserId = firstUser.id;
  secondUserId = secondUser.id;

  await new Promise<void>((resolve) => {
    httpServer.listen(0, "127.0.0.1", resolve);
  });

  const address = httpServer.address();
  assert(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  globalThis.fetch = originalFetch;
  await new Promise<void>((resolve, reject) => {
    httpServer.close((error) => error ? reject(error) : resolve());
  });
  await prisma.$disconnect();
});

test("ajoute un film partagé sans dupliquer le média", async () => {
  await favoritesService.addFavorite(firstUserId, {
    type: "movie",
    tmdbId: 157336,
  });
  await favoritesService.addFavorite(secondUserId, {
    type: "movie",
    tmdbId: 157336,
  });

  assert.equal(await prisma.media.count(), 1);
  assert.equal(await prisma.favorite.count(), 2);
});

test("ajoute une série et empêche les requêtes simultanées en double", async () => {
  const input = { type: "tv" as const, tmdbId: 1399 };
  const results = await Promise.allSettled([
    favoritesService.addFavorite(firstUserId, input),
    favoritesService.addFavorite(firstUserId, input),
  ]);

  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected").length, 1);
  assert.equal(
    await prisma.favorite.count({
      where: {
        userId: firstUserId,
        media: { tmdbId: 1399, type: "tv" },
      },
    }),
    1,
  );
});

test("isole les listes et ne rappelle pas TMDB pendant la consultation", async () => {
  let tmdbCalled = false;
  const mockedFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    tmdbCalled = true;
    throw new Error("TMDB ne doit pas être appelé");
  };

  try {
    const firstFavorites = await favoritesService.getFavorites(firstUserId);
    const secondFavorites = await favoritesService.getFavorites(secondUserId);

    assert.equal(firstFavorites.length, 2);
    assert.equal(secondFavorites.length, 1);
    assert.equal(tmdbCalled, false);
  } finally {
    // Restaure le mock TMDB pour les tests suivants
    globalThis.fetch = mockedFetch;
  }
});

test("supprime l’association sans supprimer le média", async () => {
  await favoritesService.removeFavorite(firstUserId, {
    type: "tv",
    tmdbId: 1399,
  });

  assert.equal(await prisma.media.count({ where: { tmdbId: 1399 } }), 1);
  assert.equal((await favoritesService.getFavorites(firstUserId)).length, 1);
});


test("protège les routes et valide les paramètres", async () => {
  const unauthorized = await originalFetch(`${baseUrl}/api/me/favorites`);
  const token = jwt.sign({ id: firstUserId }, process.env.AUTH_SECRET!);
  const headers = { Authorization: `Bearer ${token}` };
  const favorites = await originalFetch(`${baseUrl}/api/me/favorites`, { headers });
  const invalid = await originalFetch(`${baseUrl}/api/me/favorites/invalid/0`, {
    method: "DELETE",
    headers,
  });
  const body = await favorites.json() as { results: unknown[] };

  assert.equal(unauthorized.status, 401);
  assert.equal(favorites.status, 200);
  assert.equal(body.results.length, 1);
  assert.equal(invalid.status, 400);
});

// --- Notes et commentaires (bonus) ---

async function api(method: string, path: string, userId: number, body?: unknown) {
  const token = jwt.sign({ id: userId }, process.env.AUTH_SECRET!);
  const response = await originalFetch(`${baseUrl}/api/me/favorites${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

test("ajoute un favori avec une note et un commentaire", async () => {
  const created = await api("POST", "", firstUserId, {
    type: "movie",
    tmdbId: 9001,
    rating: 4,
    comment: "  Très bon film  ",
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.favorite.rating, 4);
  assert.equal(created.body.favorite.comment, "Très bon film");

  const list = await api("GET", "", firstUserId);
  const stored = list.body.results.find((m: { id: number }) => m.id === 9001);
  assert.equal(stored.rating, 4);
  assert.equal(stored.comment, "Très bon film");
});

test("un favori sans note ni commentaire les renvoie à null", async () => {
  const created = await api("POST", "", firstUserId, { type: "movie", tmdbId: 9002 });

  assert.equal(created.status, 201);
  assert.equal(created.body.favorite.rating, null);
  assert.equal(created.body.favorite.comment, null);
});

test("modifie la note et le commentaire, champ par champ", async () => {
  await api("POST", "", firstUserId, { type: "tv", tmdbId: 9003 });

  const rated = await api("PATCH", "/tv/9003", firstUserId, { rating: 5 });
  assert.equal(rated.status, 200);
  assert.equal(rated.body.favorite.rating, 5);
  assert.equal(rated.body.favorite.comment, null);

  // Le commentaire seul ne touche pas à la note
  const commented = await api("PATCH", "/tv/9003", firstUserId, { comment: "À revoir" });
  assert.equal(commented.body.favorite.rating, 5);
  assert.equal(commented.body.favorite.comment, "À revoir");

  // null ou chaîne vide effacent
  const cleared = await api("PATCH", "/tv/9003", firstUserId, { rating: null, comment: "   " });
  assert.equal(cleared.body.favorite.rating, null);
  assert.equal(cleared.body.favorite.comment, null);
});

test("refuse une note ou un commentaire invalide (400)", async () => {
  await api("POST", "", firstUserId, { type: "movie", tmdbId: 9004 });

  for (const body of [
    { rating: 0 },
    { rating: 6 },
    { rating: 3.5 },
    { rating: "5" },
    { comment: "x".repeat(501) },
    {},
  ]) {
    const res = await api("PATCH", "/movie/9004", firstUserId, body);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 40));
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  }

  const onCreate = await api("POST", "", firstUserId, { type: "movie", tmdbId: 9005, rating: 9 });
  assert.equal(onCreate.status, 400);
});

test("ne modifie que ses propres favoris (404 sinon)", async () => {
  await api("POST", "", firstUserId, { type: "movie", tmdbId: 9006, rating: 2 });

  // Le second utilisateur n'a pas ce favori : impossible de le noter
  const other = await api("PATCH", "/movie/9006", secondUserId, { rating: 5 });
  assert.equal(other.status, 404);
  assert.equal(other.body.error.code, "FAVORITE_NOT_FOUND");

  const mine = await api("GET", "", firstUserId);
  assert.equal(mine.body.results.find((m: { id: number }) => m.id === 9006).rating, 2);

  const unauthorized = await originalFetch(`${baseUrl}/api/me/favorites/movie/9006`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rating: 1 }),
  });
  assert.equal(unauthorized.status, 401);
});
