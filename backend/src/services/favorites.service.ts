import { Prisma } from "../generated/prisma/client.js";
import { HttpError } from "../errors/HttpError.js";
import { prisma } from "../lib/db.js";
import type {
  FavoriteInput,
  FavoriteParams,
  FavoriteUpdateInput,
} from "../schemas/favorites.schema.js";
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

// Formate un favori : le média + la note, le commentaire et la date d'ajout de l'utilisateur
function formatFavorite(favorite: {
  rating: number | null;
  comment: string | null;
  createdAt: Date;
  media: Parameters<typeof formatMedia>[0];
}) {
  return {
    ...formatMedia(favorite.media),
    rating: favorite.rating,
    comment: favorite.comment,
    added_at: favorite.createdAt.toISOString(),
  };
}

// Récupère les favoris depuis la base locale
async function getFavorites(userId: number) {
  const favorites = await prisma.favorite.findMany({
    where: { userId },
    include: { media: true },
    orderBy: { createdAt: "desc" },
  });

  return favorites.map(formatFavorite);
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

      const favorite = await transaction.favorite.create({
        data: {
          userId,
          mediaId: media.id,
          rating: input.rating ?? null,
          comment: input.comment ?? null,
        },
        include: { media: true },
      });

      return formatFavorite(favorite);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new HttpError(409, "FAVORITE_ALREADY_EXISTS", "Cette œuvre est déjà dans vos favoris.");
    }

    throw error;
  }
}

// Modifie la note et/ou le commentaire d'un favori (seuls les champs fournis changent)
async function updateFavorite(userId: number, params: FavoriteParams, input: FavoriteUpdateInput) {
  const favorite = await prisma.favorite.findFirst({
    where: { userId, media: { tmdbId: params.tmdbId, type: params.type } },
    select: { id: true },
  });

  if (!favorite) {
    throw new HttpError(404, "FAVORITE_NOT_FOUND", "Ce favori n’existe pas.");
  }

  const updated = await prisma.favorite.update({
    where: { id: favorite.id },
    data: {
      ...(input.rating !== undefined && { rating: input.rating }),
      ...(input.comment !== undefined && { comment: input.comment }),
    },
    include: { media: true },
  });

  return formatFavorite(updated);
}

// Supprime uniquement l’association favorite
async function removeFavorite(userId: number, input: FavoriteParams) {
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
  updateFavorite,
  removeFavorite,
};
