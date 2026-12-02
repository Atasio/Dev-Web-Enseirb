import { readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// Base de test jetable, recréée à chaque fichier de test
const dbPath = path.resolve("prisma/test.db");
rmSync(dbPath, { force: true });

// On rejoue toutes les migrations dans l'ordre (sans l'outil sqlite3)
const db = new DatabaseSync(dbPath);
const migrationsDir = path.resolve("prisma/migrations");
for (const name of readdirSync(migrationsDir).filter((n) =>
    !n.endsWith(".toml")).sort()) {
    db.exec(readFileSync(path.join(migrationsDir, name, "migration.sql"), "utf8"));
}
db.close();

// Variables d'env de test : jamais les vrais secrets du .env
process.env.DATABASE_URL = `file:${dbPath}`;
process.env.AUTH_SECRET = "test-secret";
process.env.AUTH_SECRET_EXPIRES_IN = "15m";
process.env.AUTH_REFRESH_SECRET = "test-refresh-secret";
process.env.AUTH_REFRESH_SECRET_EXPIRES_IN = "24h";
process.env.TMDB_API_KEY = "test-tmdb-key";