import cors from "cors";
import express from "express";
import moviesRoutes from "./routes/movies.route.js";
import authRoutes from "./routes/auth.route.js";
import favoritesRoutes from "./routes/favorites.route.js";
import { requireAuth } from "./middlewares/AuthMiddleware.js";
import { errorMiddleware } from "./middlewares/ErrorMiddleware.js";

export const app = express();

// Autoriser les requêtes du frontend
app.use(
  cors({
    origin: process.env.FRONTEND_URL ?? "http://localhost:5173",
  }),
);

// Permettre à Express de lire les données JSON
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", service: "seenflix-api" });
});

// Enregistrer les routes
app.use("/api/movies", requireAuth, moviesRoutes);
app.use("/api/me/favorites", requireAuth, favoritesRoutes);
app.use("/auth", authRoutes);

// Gérer les routes inexistantes
app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "La ressource demandée n'existe pas.",
    },
  });
});

// Gestion centralisée des erreurs (Zod, HttpError, inattendues)
app.use(errorMiddleware);
