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

// Construit les détails communs simulés
function mediaDetailsBase() {
    return {
        id: 157336,
        poster_path: "/poster.jpg",
        backdrop_path: "/backdrop.jpg",
        vote_average: 8.5,
        vote_count: 1200,
        overview: "Une histoire",
        original_language: "en",
        status: "Released",
        genres: [{ id: 18, name: "Drame" }],
        production_countries: [{ iso_3166_1: "US", name: "États-Unis" }],
        production_companies: [{ id: 1, name: "Studio", logo_path: null,
            origin_country: "US" }],
        credits: {
            cast: [{ id: 1, name: "Actrice", character: "Pilote", profile_path:
                    "/actor.jpg" }],
            crew: [{ id: 2, name: "Réalisateur", job: "Director" }],
        },
        videos: {
            results: [
                { id: "en", name: "Original trailer", key: "english", site: "YouTube",
                    type: "Trailer", official: true, iso_639_1: "en" },
                { id: "fr", name: "Bande-annonce", key: "french", site: "YouTube",
                    type: "Trailer", official: true, iso_639_1: "fr" },
            ],
        },
        recommendations: {
            results: [{ id: 3, title: "Film recommandé", poster_path: null,
                vote_average: 7.2, overview: "Suggestion" }],
        },
    };
}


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

describe("GET /movies/:type/:id", () => {
    it("uniformise les détails enrichis d'un film", async () => {
        tmdbResponder = () => json({
            ...mediaDetailsBase(),
            title: "Interstellar",
            original_title: "Interstellar",
            release_date: "2014-11-05",
            runtime: 169,
            budget: 165000000,
            revenue: 731000000,
        });

        const res = await get("/movies/movie/157336");

        expect(res.status).toBe(200);
        expect(tmdbCalls).toHaveLength(1);
        expect(tmdbCalls[0]?.searchParams.get("append_to_response"))
            .toBe("credits,videos,recommendations");
        expect(res.body.creators).toEqual([{ id: 2, name: "Réalisateur" }]);
        expect(res.body.cast[0]).toEqual({ id: 1, name: "Actrice", character: "Pilote",
            profile_path: "/actor.jpg" });
        expect(res.body.trailers[0].key).toBe("french");
        expect(res.body.recommendations[0]).toMatchObject({ id: 3, type: "movie",
            title: "Film recommandé" });
        expect(res.body.budget).toBe(165000000);
        expect(res.body.revenue).toBe(731000000);
    });

    it("uniformise une série, ses saisons et ses informations absentes", async () => {
        tmdbResponder = () => json({
            ...mediaDetailsBase(),
            id: 1399,
            name: "Le Trône de fer",
            original_name: "Game of Thrones",
            first_air_date: "2011-04-17",
            episode_run_time: null,
            number_of_seasons: 8,
            number_of_episodes: 73,
            created_by: [{ id: 4, name: "Créateur" }],
            networks: [{ id: 5, name: "HBO", logo_path: "/hbo.png", origin_country: "US" }],
            seasons: [{ id: 6, name: "Saison 1", season_number: 1, episode_count: 10,
                air_date: null, overview: "", poster_path: null }],
            videos: { results: [] },
            recommendations: { results: [{ id: 7, name: "Autre série", poster_path: null,
                vote_average: 0, overview: "" }] },
        });

        const res = await get("/movies/tv/1399");

        expect(res.status).toBe(200);
        expect(res.body.original_title).toBe("Game of Thrones");
        expect(res.body.creators).toEqual([{ id: 4, name: "Créateur" }]);
        expect(res.body.runtime).toBeNull();
        expect(res.body.trailers).toEqual([]);
        expect(res.body.networks[0].name).toBe("HBO");
        expect(res.body.seasons[0]).toMatchObject({ name: "Saison 1", air_date: "",
            poster_path: null });
        expect(res.body.recommendations[0].type).toBe("tv");
        expect(res.body.budget).toBeNull();
    });

    it("gère une œuvre à venir sans vote ni métadonnées secondaires", async () => {
        tmdbResponder = () => json({
            id: 10,
            title: "Film à venir",
            release_date: "2027-05-01",
            runtime: null,
            poster_path: null,
            backdrop_path: null,
            vote_average: 0,
            vote_count: 0,
            overview: "",
            original_language: "fr",
            status: "Post Production",
            genres: [],
            budget: 0,
            revenue: 0,
        });

        const res = await get("/movies/movie/10");

        expect(res.status).toBe(200);
        expect(res.body.vote_count).toBe(0);
        expect(res.body.budget).toBeNull();
        expect(res.body.revenue).toBeNull();
        expect(res.body.cast).toEqual([]);
        expect(res.body.trailers).toEqual([]);
        expect(res.body.recommendations).toEqual([]);
    });
});
