import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";


if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // Lancé par "npm run db:seed" (Prisma 7 ne le lance plus automatiquement)
    seed: "node --env-file-if-exists=.env --import tsx prisma/seed.ts",
  },
  datasource: { url: env("DATABASE_URL") },
});
