import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        environment: "node",
        // Exécuté avant chaque fichier de test : base de test + variables d'env
        setupFiles: ["./tests/setup.ts"],
        // Les fichiers partagent la même base SQLite : on les lance un par un
        fileParallelism: false,
        // Le test favoris de Zahir utilise encore node:test (décision A plus tard)
        exclude: [...configDefaults.exclude, "tests/favorites.test.ts"],
        coverage: {
            provider: "v8",
            include: ["src/**/*.ts"],
            exclude: ["src/generated/**", "src/server.ts"],
            reporter: ["text", "html"],
        },
    },
});