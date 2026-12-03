import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { app } from "../src/app.js";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe("Documentation OpenAPI", () => {
    it("sert Swagger UI sur /docs", async () => {
        const res = await fetch(`${baseUrl}/docs/`);

        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toContain("text/html");
        expect(await res.text()).toContain("swagger-ui");
    });

    it("sert la spec brute valide sur /docs/openapi.yaml", async () => {
        const res = await fetch(`${baseUrl}/docs/openapi.yaml`);
        const spec = parse(await res.text());

        expect(res.status).toBe(200);
        expect(spec.openapi).toMatch(/^3\./);
        expect(Object.keys(spec.paths)).toEqual(
            expect.arrayContaining(["/auth/login", "/me/favorites", "/me/favorites/{type}/{tmdbId}"]),
        );
    });

    it("décrit chaque route d'auth avec ses codes d'erreur", async () => {
        const spec = parse(await (await fetch(`${baseUrl}/docs/openapi.yaml`)).text());

        expect(spec.paths["/auth/login"].post.responses).toHaveProperty("401");
        expect(spec.paths["/me/favorites/{type}/{tmdbId}"]).toHaveProperty("patch");
    });
});
