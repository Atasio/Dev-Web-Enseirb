import assert from "node:assert/strict";
import { createServer } from "node:http";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, test } from "vitest";
import { app } from "../src/app.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { prisma } from "../src/lib/db.js";
import { favoritesService } from "../src/services/favorites.service.js";

// La base de test et les variables d'environnement sont préparées par tests/setup.ts
const databaseUrl = process.env.DATABASE_URL!;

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
  globalThis.fetch = async () => {
    tmdbCalled = true;
    throw new Error("TMDB ne doit pas être appelé");
  };

  const firstFavorites = await favoritesService.getFavorites(firstUserId);
  const secondFavorites = await favoritesService.getFavorites(secondUserId);

  assert.equal(firstFavorites.length, 2);
  assert.equal(secondFavorites.length, 1);
  assert.equal(tmdbCalled, false);
});

test("supprime l’association sans supprimer le média", async () => {
  await favoritesService.removeFavorite(firstUserId, {
    type: "tv",
    tmdbId: 1399,
  });

  assert.equal(await prisma.media.count({ where: { tmdbId: 1399 } }), 1);
  assert.equal((await favoritesService.getFavorites(firstUserId)).length, 1);
});

test("conserve les favoris avec un nouveau client Prisma", async () => {
  const adapter = new PrismaBetterSqlite3({ url: databaseUrl });
  const independentClient = new PrismaClient({ adapter });
  const count = await independentClient.favorite.count({
    where: { userId: secondUserId },
  });
  await independentClient.$disconnect();

  assert.equal(count, 1);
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
