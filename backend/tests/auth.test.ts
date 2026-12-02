import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";

let server: Server;
let baseUrl: string;

// Démarre l'API sur un port libre le temps des tests
beforeAll(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

// Envoie un POST JSON et renvoie le statut et le corps de la réponse
async function post(path: string, body: unknown) {
    const res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
}

// Appelle une route protégée (GET /me/favorites) avec un access token
async function getFavorites(accessToken?: string) {
    const res = await fetch(`${baseUrl}/me/favorites`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    return { status: res.status, body: await res.json() };
}

const password = "motdepasse123";
let counter = 0;
// Email unique à chaque appel : les tests ne dépendent pas les uns des autres
const newEmail = () => `user${++counter}@test.dev`;

// Crée un compte puis se connecte, renvoie la réponse du login
async function registerAndLogin() {
    const email = newEmail();
    await post("/auth/register", { email, password });
    const { body } = await post("/auth/login", { email, password });
    return body as { accessToken: string; refreshToken: string; user: { id: number;
            email: string } };
}

describe("POST /auth/register", () => {
    it("crée un compte sans renvoyer le mot de passe", async () => {
        const email = newEmail();
        const res = await post("/auth/register", { email, password });

        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({ email });
        expect(res.body).not.toHaveProperty("passwordHash");
    });

    it("refuse un email déjà utilisé (409)", async () => {
        const email = newEmail();
        await post("/auth/register", { email, password });
        const res = await post("/auth/register", { email, password });

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("EMAIL_ALREADY_USED");
    });

    it("refuse un email ou un mot de passe invalide (400)", async () => {
        const badEmail = await post("/auth/register", { email: "pas-un-email", password
        });
        const shortPassword = await post("/auth/register", { email: newEmail(), password:
                "123" });

        expect(badEmail.status).toBe(400);
        expect(shortPassword.status).toBe(400);
    });
});

describe("POST /auth/login", () => {
    it("connecte avec les bons identifiants", async () => {
        const email = newEmail();
        await post("/auth/register", { email, password });
        const res = await post("/auth/login", { email, password });

        expect(res.status).toBe(200);
        expect(res.body.user.email).toBe(email);
        expect(res.body.accessToken).toEqual(expect.any(String));
        expect(res.body.refreshToken).toEqual(expect.any(String));
    });

    it("refuse un mauvais mot de passe (401)", async () => {
        const email = newEmail();
        await post("/auth/register", { email, password });
        const res = await post("/auth/login", { email, password: "mauvais-mdp" });

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
    });

    it("refuse un email inconnu avec la même erreur (401)", async () => {
        const res = await post("/auth/login", { email: newEmail(), password });

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
    });
});

describe("Access token JWT sur une route protégée", () => {
    it("accepte un token valide", async () => {
        const { accessToken } = await registerAndLogin();
        const res = await getFavorites(accessToken);

        expect(res.status).toBe(200);
    });

    it("refuse une requête sans token (401)", async () => {
        const res = await getFavorites();

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("UNAUTHORIZED");
    });

    it("refuse un token invalide ou mal signé (401)", async () => {
        const garbage = await getFavorites("pas-un-jwt");
        const wrongSecret = await getFavorites(jwt.sign({ id: 1 }, "autre-secret"));

        expect(garbage.status).toBe(401);
        expect(wrongSecret.status).toBe(401);
        expect(wrongSecret.body.error.code).toBe("UNAUTHORIZED");
    });

    it("refuse un token expiré avec TOKEN_EXPIRED (401)", async () => {
        // Token signé avec le bon secret mais expiré depuis une minute
        const expired = jwt.sign(
            { id: 1, exp: Math.floor(Date.now() / 1000) - 60 },
            process.env.AUTH_SECRET!,
        );
        const res = await getFavorites(expired);

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("TOKEN_EXPIRED");
    });
});

describe("POST /auth/refresh", () => {
    it("renvoie une nouvelle paire de tokens utilisable", async () => {
        const { refreshToken } = await registerAndLogin();
        const res = await post("/auth/refresh", { refreshToken });

        expect(res.status).toBe(200);
        expect(res.body.refreshToken).not.toBe(refreshToken);
        expect((await getFavorites(res.body.accessToken)).status).toBe(200);
    });

    it("refuse l'ancien refresh token après rotation (401)", async () => {
        const { refreshToken } = await registerAndLogin();
        await post("/auth/refresh", { refreshToken });
        const reused = await post("/auth/refresh", { refreshToken });

        expect(reused.status).toBe(401);
        expect(reused.body.error.code).toBe("INVALID_REFRESH_TOKEN");
    });

    it("refuse un refresh token révoqué par logout (401)", async () => {
        const { refreshToken } = await registerAndLogin();
        const logout = await post("/auth/logout", { refreshToken });
        const res = await post("/auth/refresh", { refreshToken });

        expect(logout.status).toBe(204);
        expect(res.status).toBe(401);
    });

    it("refuse un refresh token invalide (401)", async () => {
        const res = await post("/auth/refresh", { refreshToken: "pas-un-jwt" });

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("INVALID_REFRESH_TOKEN");
    });
});