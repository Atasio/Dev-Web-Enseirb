-- CreateTable
CREATE TABLE "Media" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tmdbId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "posterPath" TEXT,
    "overview" TEXT NOT NULL,
    "voteAverage" REAL NOT NULL,
    "releaseDate" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- PreserveData
INSERT INTO "Media" (
    "tmdbId",
    "type",
    "title",
    "posterPath",
    "overview",
    "voteAverage",
    "releaseDate",
    "createdAt",
    "updatedAt"
)
SELECT DISTINCT
    "tmdbId",
    "type",
    '',
    NULL,
    '',
    0,
    '',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Favorite";

-- CreateTable
CREATE TABLE "Favorite_new" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "mediaId" INTEGER NOT NULL,
    "rating" INTEGER,
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Favorite_new_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Favorite_new_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- PreserveData
INSERT INTO "Favorite_new" (
    "id",
    "userId",
    "mediaId",
    "rating",
    "comment",
    "createdAt"
)
SELECT
    "Favorite"."id",
    "Favorite"."userId",
    "Media"."id",
    "Favorite"."rating",
    "Favorite"."comment",
    "Favorite"."createdAt"
FROM "Favorite"
INNER JOIN "Media"
    ON "Media"."tmdbId" = "Favorite"."tmdbId"
    AND "Media"."type" = "Favorite"."type";

-- ReplaceTable
DROP TABLE "Favorite";
ALTER TABLE "Favorite_new" RENAME TO "Favorite";

-- CreateIndex
CREATE UNIQUE INDEX "Media_tmdbId_type_key" ON "Media"("tmdbId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "Favorite_userId_mediaId_key" ON "Favorite"("userId", "mediaId");
