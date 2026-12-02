import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { cache } from "../src/utils/cache.js";

let server: Server;
let baseUrl: string;

const realFetch = globalThis.fetch;
// Réponse que le faux TMDB renverra ; chaque test la choisit
let tmdbResponder: (url: URL) => Response;
// URLs TMDB appelées pendant le test
let tmdbCalls: URL[];

// Construit une réponse HTTP JSON
const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type":
                "application/json" } });

beforeAll(async () => {
    // Faux fetch : TMDB est simulé, les appels à notre API passent normalement
    vi.stubGlobal("fetch", (input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : input.toString());
        if (url.hostname === "api.themoviedb.org") {
            tmdbCalls.push(url);
            return Promise.resolve(tmdbResponder(url));
        }
        return realFetch(input, init);
    });
    // Les erreurs 500 attendues sont loggées par errorMiddleware : on évite le bruit
    vi.spyOn(console, "error").mockImplementation(() => {});

    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});

afterAll(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  // Le cache TMDB garderait la réponse d'un test précédent pour la même recherche
  cache.clear();
    tmdbCalls = [];
    tmdbResponder = () => json({ status_message: "non simulé" }, 500);
});

// Appelle notre API et renvoie le statut et le corps
async function get(path: string) {
    const res = await fetch(`${baseUrl}${path}`);
    return { status: res.status, body: await res.json() };
}

const searchPage = (results: unknown[]) => ({
    page: 1,
    results,
    total_pages: results.length ? 1 : 0,
    total_results: results.length,
});


describe("GET /movies/search", () => {
    it("renvoie films et séries, sans les personnes", async () => {
        tmdbResponder = () =>
            json(
                searchPage([
                    { media_type: "movie", id: 1, title: "Interstellar", poster_path: "/i.jpg",
                        vote_average: 8.4, overview: "Espace" },
                    { media_type: "tv", id: 2, name: "Dark", poster_path: null, vote_average:
                            8.7, overview: "Temps" },
                    { media_type: "person", id: 3 },
                ]),
            );
        const res = await get("/movies/search?q=inter");

        expect(res.status).toBe(200);
        expect(tmdbCalls[0]?.searchParams.get("query")).toBe("inter");
        expect(res.body.results).toEqual([
            { id: 1, title: "Interstellar", type: "movie", poster_path: "/i.jpg",
                vote_average: 8.4, overview: "Espace" },
            { id: 2, title: "Dark", type: "tv", poster_path: null, vote_average: 8.7,
                overview: "Temps" },
        ]);
    });

    it("renvoie une liste vide quand il n'y a aucun résultat", async () => {
        tmdbResponder = () => json(searchPage([]));
        const res = await get("/movies/search?q=zzzzzz");

        expect(res.status).toBe(200);
        expect(res.body.results).toEqual([]);
        expect(res.body.total_results).toBe(0);
    });

    it("refuse une recherche vide ou absente (400) sans appeler TMDB", async () => {
        const blank = await get("/movies/search?q=%20%20");
        const missing = await get("/movies/search");

        expect(blank.status).toBe(400);
        expect(missing.status).toBe(400);
        expect(tmdbCalls).toHaveLength(0);
    });

    it("renvoie 500 si TMDB répond en erreur", async () => {
        tmdbResponder = () => json({ status_message: "Invalid API key" }, 401);
        const res = await get("/movies/search?q=inter");

        expect(res.status).toBe(500);
    });

    it("renvoie 500 si la réponse de TMDB est invalide", async () => {
        tmdbResponder = () => json({ results: "pas un tableau" });
        const res = await get("/movies/search?q=inter");

        expect(res.status).toBe(500);
    });

});
