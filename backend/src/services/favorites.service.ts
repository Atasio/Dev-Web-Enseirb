import { Prisma } from "../generated/prisma/client.js";
import { HttpError } from "../errors/HttpError.js";
import { prisma } from "../lib/db.js";
import type { FavoriteInput } from "../schemas/favorites.schema.js";
import { getMovieDetails } from "./movies.service.js";

// Formate un média local pour le frontend
function formatMedia(media: {
  tmdbId: number;
  type: "movie" | "tv";
  title: string;
  posterPath: string | null;
  overview: string;
  voteAverage: number;
  releaseDate: string;
}) {
  return {
    id: media.tmdbId,
    type: media.type,
    title: media.title,
    poster_path: media.posterPath,
    overview: media.overview,
    vote_average: media.voteAverage,
    release_date: media.releaseDate,
  };
}

// Récupère les favoris depuis la base locale
async function getFavorites(userId: number) {
  const favorites = await prisma.favorite.findMany({
    where: { userId },
    include: { media: true },
    orderBy: { createdAt: "desc" },
  });

  return favorites.map((favorite) => formatMedia(favorite.media));
}

// Ajoute une œuvre aux favoris
async function addFavorite(userId: number, input: FavoriteInput) {
  const existingMedia = await prisma.media.findUnique({
    where: {
      tmdbId_type: {
        tmdbId: input.tmdbId,
        type: input.type,
      },
    },
  });
  const details = existingMedia
    ? null
    : await getMovieDetails(input.type, input.tmdbId);

  try {
    return await prisma.$transaction(async (transaction) => {
      const media = existingMedia ?? await transaction.media.upsert({
        where: {
          tmdbId_type: {
            tmdbId: input.tmdbId,
            type: input.type,
          },
        },
        update: {},
        create: {
          tmdbId: details!.id,
          type: details!.type,
          title: details!.title,
          posterPath: details!.poster_path,
          overview: details!.overview,
          voteAverage: details!.vote_average,
          releaseDate: details!.release_date,
        },
      });

      await transaction.favorite.create({
        data: {
          userId,
          mediaId: media.id,
        },
      });

      return formatMedia(media);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new HttpError(409, "FAVORITE_ALREADY_EXISTS", "Cette œuvre est déjà dans vos favoris.");
    }

    throw error;
  }
}

// Supprime uniquement l’association favorite
async function removeFavorite(userId: number, input: FavoriteInput) {
  const result = await prisma.favorite.deleteMany({
    where: {
      userId,
      media: {
        tmdbId: input.tmdbId,
        type: input.type,
      },
    },
  });

  if (result.count === 0) {
    throw new HttpError(404, "FAVORITE_NOT_FOUND", "Ce favori n’existe pas.");
  }
}

export const favoritesService = {
  getFavorites,
  addFavorite,
  removeFavorite,
};
