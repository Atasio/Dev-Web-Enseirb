import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { parse } from "yaml";

// openapi.yaml est à la racine de backend/ (même chemin relatif depuis src/ et dist/)
const specUrl = new URL("../../openapi.yaml", import.meta.url);

// Documentation de l'API : Swagger UI sur /docs, spec brute sur /docs/openapi.yaml
export function createDocsRouter() {
  const rawSpec = readFileSync(specUrl, "utf8");
  const router = Router();

  router.get("/openapi.yaml", (_req, res) => {
    res.type("application/yaml").send(rawSpec);
  });
  router.use("/", swaggerUi.serve, swaggerUi.setup(parse(rawSpec), {
    customSiteTitle: "SeenFlix API",
  }));

  return router;
}
