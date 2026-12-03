import { z } from "zod";

// Note sur 5 et commentaire court : optionnels, `null` pour les effacer
const ratingSchema = z
  .number("La note doit être un nombre.")
  .int("La note doit être un entier.")
  .min(1, "La note minimale est 1.")
  .max(5, "La note maximale est 5.")
  .nullable();

const commentSchema = z
  .string("Le commentaire doit être du texte.")
  .trim()
  .max(500, "Le commentaire ne doit pas dépasser 500 caractères.")
  // Un commentaire vide revient à supprimer le commentaire
  .transform((value) => (value === "" ? null : value))
  .nullable();

const favoriteBodySchema = z.object({
  tmdbId: z.number().int().positive(),
  type: z.enum(["movie", "tv"]),
  rating: ratingSchema.optional(),
  comment: commentSchema.optional(),
});

// Modification : au moins un des deux champs doit être fourni
const favoriteUpdateSchema = z
  .object({
    rating: ratingSchema.optional(),
    comment: commentSchema.optional(),
  })
  .refine((data) => data.rating !== undefined || data.comment !== undefined, {
    message: "Fournissez une note ou un commentaire.",
  });

const favoriteParamsSchema = z.object({
  tmdbId: z.coerce.number().int().positive(),
  type: z.enum(["movie", "tv"]),
});

export type FavoriteInput = z.infer<typeof favoriteBodySchema>;
export type FavoriteUpdateInput = z.infer<typeof favoriteUpdateSchema>;
export type FavoriteParams = z.infer<typeof favoriteParamsSchema>;

export const favoritesSchema = {
  favoriteBodySchema,
  favoriteUpdateSchema,
  favoriteParamsSchema,
};
