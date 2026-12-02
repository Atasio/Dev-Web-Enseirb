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
            // generated : code Prisma ; server.ts : démarrage ; interfaces : types seuls, rien à exécuter
            exclude: ["src/generated/**", "src/server.ts", "src/interfaces/**"],
            reporter: ["text", "html"],
            // La consigne demande au moins 50 % : test:coverage échoue en dessous
            thresholds: {
                lines: 50,
                statements: 50,
                functions: 50,
            },
        },
    },
});