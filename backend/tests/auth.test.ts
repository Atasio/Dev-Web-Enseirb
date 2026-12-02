import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";

const databasePath = path.resolve("prisma/auth-test.db");

if (existsSync(databasePath)) unlinkSync(databasePath);
writeFileSync(databasePath, "");

// Applique toutes les migrations dans l'ordre
const migrationsDir = path.resolve("prisma/migrations");
for (const dir of readdirSync(migrationsDir).sort()) {
  const file = path.join(migrationsDir, dir, "migration.sql");
  if (existsSync(file)) {
    execFileSync("sqlite3", [databasePath], { input: readFileSync(file, "utf8") });
  }
}

process.env.DATABASE_URL = `file:${databasePath.replaceAll("\\", "/")}`;
process.env.AUTH_SECRET = "auth-test-access-secret";
process.env.AUTH_SECRET_EXPIRES_IN = "15m";
process.env.AUTH_REFRESH_SECRET = "auth-test-refresh-secret";
process.env.AUTH_REFRESH_SECRET_EXPIRES_IN = "24h";

const { app } = await import("../src/app.js");
const { prisma } = await import("../src/lib/db.js");

const httpServer = createServer(app);
let baseUrl = "";

const credentials = { email: "alice@example.org", password: "Passw0rd!" };

async function post(url: string, body: unknown) {
  const response = await fetch(`${baseUrl}/api/auth${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function login() {
  const { body } = await post("/login", credentials);
  return body as { user: { id: number }; accessToken: string; refreshToken: string };
}

before(async () => {
  await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const address = httpServer.address();
  assert(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    httpServer.close((error) => (error ? reject(error) : resolve()));
  });
  await prisma.$disconnect();
  if (existsSync(databasePath)) unlinkSync(databasePath);
});

test("inscription : crée l'utilisateur sans exposer le hash", async () => {
  const { status, body } = await post("/register", credentials);

  assert.equal(status, 201);
  assert.equal(body.email, credentials.email);
  assert.equal("passwordHash" in body, false);

  const stored = await prisma.user.findUnique({ where: { email: credentials.email } });
  assert.notEqual(stored?.passwordHash, credentials.password);
});

test("inscription : email déjà pris -> 409", async () => {
  const { status, body } = await post("/register", credentials);

  assert.equal(status, 409);
  assert.equal(body.error.code, "EMAIL_ALREADY_USED");
});

test("inscription : données invalides -> 400 VALIDATION_ERROR", async () => {
  const badEmail = await post("/register", { email: "pas-un-email", password: "Passw0rd!" });
  const shortPassword = await post("/register", { email: "bob@example.org", password: "123" });

  assert.equal(badEmail.status, 400);
  assert.equal(badEmail.body.error.code, "VALIDATION_ERROR");
  assert.equal(shortPassword.status, 400);
  assert.equal(shortPassword.body.error.details[0].field, "password");
});

test("connexion : renvoie des JWT valides pour le bon utilisateur", async () => {
  const { user, accessToken, refreshToken } = await login();

  const access = jwt.verify(accessToken, process.env.AUTH_SECRET!) as { id: number };
  const refresh = jwt.verify(refreshToken, process.env.AUTH_REFRESH_SECRET!) as { id: number };
  assert.equal(access.id, user.id);
  assert.equal(refresh.id, user.id);
  assert.equal("passwordHash" in user, false);

  // Les deux secrets sont distincts : un access token n'est pas un refresh token
  assert.throws(() => jwt.verify(accessToken, process.env.AUTH_REFRESH_SECRET!));
  const asRefresh = await post("/refresh", { refreshToken: accessToken });
  assert.equal(asRefresh.status, 401);
});

test("connexion : mauvais mot de passe et email inconnu -> même 401", async () => {
  const wrongPassword = await post("/login", { ...credentials, password: "MauvaisMdp1" });
  const unknownEmail = await post("/login", { email: "inconnu@example.org", password: "Passw0rd!" });

  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownEmail.status, 401);
  assert.equal(wrongPassword.body.error.code, "INVALID_CREDENTIALS");
  assert.deepEqual(unknownEmail.body, wrongPassword.body);
});

test("refresh token : stocké hashé en base, jamais en clair", async () => {
  const { refreshToken } = await login();

  const tokens = await prisma.refreshToken.findMany();
  assert(tokens.length > 0);
  assert(tokens.every((t) => t.tokenHash !== refreshToken && !refreshToken.includes(t.tokenHash)));
});

test("refresh : rotation, l'ancien refresh token est rejeté", async () => {
  const first = await login();

  const refreshed = await post("/refresh", { refreshToken: first.refreshToken });
  assert.equal(refreshed.status, 200);
  assert.notEqual(refreshed.body.refreshToken, first.refreshToken);
  jwt.verify(refreshed.body.accessToken, process.env.AUTH_SECRET!);

  const replay = await post("/refresh", { refreshToken: first.refreshToken });
  assert.equal(replay.status, 401);
  assert.equal(replay.body.error.code, "INVALID_REFRESH_TOKEN");

  const next = await post("/refresh", { refreshToken: refreshed.body.refreshToken });
  assert.equal(next.status, 200);
});

test("refresh : requêtes simultanées avec le même token, une seule réussit", async () => {
  const { refreshToken } = await login();

  const results = await Promise.all([
    post("/refresh", { refreshToken }),
    post("/refresh", { refreshToken }),
  ]);

  assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
});

test("refresh : token falsifié ou corps invalide", async () => {
  const forged = jwt.sign({ id: 1 }, "mauvais-secret");
  assert.equal((await post("/refresh", { refreshToken: forged })).status, 401);
  assert.equal((await post("/refresh", {})).status, 400);
});

test("déconnexion : révoque le refresh token (idempotent)", async () => {
  const { refreshToken } = await login();

  assert.equal((await post("/logout", { refreshToken })).status, 204);
  assert.equal((await post("/logout", { refreshToken })).status, 204);
  assert.equal((await post("/refresh", { refreshToken })).status, 401);
});

test("middleware d'auth : absent, invalide, expiré, valide", async () => {
  const url = `${baseUrl}/api/me/favorites`;
  const { user, accessToken } = await login();

  const missing = await fetch(url);
  const invalid = await fetch(url, { headers: { Authorization: "Bearer n-importe-quoi" } });
  const expiredToken = jwt.sign({ id: user.id }, process.env.AUTH_SECRET!, { expiresIn: -10 });
  const expired = await fetch(url, { headers: { Authorization: `Bearer ${expiredToken}` } });
  const valid = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });

  assert.equal(missing.status, 401);
  assert.equal(((await missing.json()) as any).error.code, "UNAUTHORIZED");
  assert.equal(invalid.status, 401);
  assert.equal(((await invalid.json()) as any).error.code, "UNAUTHORIZED");
  assert.equal(expired.status, 401);
  assert.equal(((await expired.json()) as any).error.code, "TOKEN_EXPIRED");
  assert.equal(valid.status, 200);
});
