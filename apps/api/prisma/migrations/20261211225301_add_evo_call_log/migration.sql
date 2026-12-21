-- CreateTable
CREATE TABLE "EvoCallLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "EvoCallLog_createdAt_idx" ON "EvoCallLog"("createdAt");
