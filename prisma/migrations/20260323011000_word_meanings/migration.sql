-- CreateTable
CREATE TABLE "WordMeaning" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "wordClass" TEXT,
    "meaning" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WordMeaning_pkey" PRIMARY KEY ("id")
);

-- Migrate existing translations into meanings
INSERT INTO "WordMeaning" ("id", "wordId", "wordClass", "meaning", "createdAt", "updatedAt")
SELECT
    CONCAT('wm_', md5(CONCAT(src."wordId", '|', COALESCE(src."wordClass", ''), '|', src."meaning"))) AS "id",
    src."wordId",
    src."wordClass",
    src."meaning",
    src."createdAt",
    src."updatedAt"
FROM (
    SELECT "id" AS "wordId", "wordClass", BTRIM("translated1") AS "meaning", "createdAt", "updatedAt" FROM "Word"
    UNION
    SELECT "id", "wordClass", BTRIM("translated2"), "createdAt", "updatedAt" FROM "Word" WHERE "translated2" IS NOT NULL
    UNION
    SELECT "id", "wordClass", BTRIM("translated3"), "createdAt", "updatedAt" FROM "Word" WHERE "translated3" IS NOT NULL
    UNION
    SELECT "id", "wordClass", BTRIM("translated4"), "createdAt", "updatedAt" FROM "Word" WHERE "translated4" IS NOT NULL
    UNION
    SELECT "id", "wordClass", BTRIM("translated5"), "createdAt", "updatedAt" FROM "Word" WHERE "translated5" IS NOT NULL
) AS src
WHERE src."meaning" IS NOT NULL
  AND src."meaning" <> '';

-- CreateIndex
CREATE INDEX "WordMeaning_wordId_idx" ON "WordMeaning"("wordId");

-- AddForeignKey
ALTER TABLE "WordMeaning" ADD CONSTRAINT "WordMeaning_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Word"
    DROP COLUMN "wordClass",
    DROP COLUMN "translated1",
    DROP COLUMN "translated2",
    DROP COLUMN "translated3",
    DROP COLUMN "translated4",
    DROP COLUMN "translated5";
