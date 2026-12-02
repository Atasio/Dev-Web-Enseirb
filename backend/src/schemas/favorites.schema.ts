import { z } from "zod";

const favoriteBodySchema = z.object({
  tmdbId: z.number().int().positive(),
  type: z.enum(["movie", "tv"]),
});

const favoriteParamsSchema = z.object({
  tmdbId: z.coerce.number().int().positive(),
  type: z.enum(["movie", "tv"]),
});

export type FavoriteInput = z.infer<typeof favoriteBodySchema>;

export const favoritesSchema = {
  favoriteBodySchema,
  favoriteParamsSchema,
};
