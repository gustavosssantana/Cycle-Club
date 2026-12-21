-- CreateTable
CREATE TABLE "SignupVerification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "cpf" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "birthDate" DATETIME NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" DATETIME NOT NULL,
    "consumedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "evoMemberId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "cpf" TEXT,
    "phone" TEXT,
    "birthDate" DATETIME NOT NULL,
    "photoUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "favoriteSpotNumber" INTEGER,
    "appearInRanking" BOOLEAN NOT NULL DEFAULT false,
    "fitcoinsBalance" INTEGER NOT NULL DEFAULT 0,
    "referralCode" TEXT NOT NULL,
    "referredByMemberId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Member_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Member_referredByMemberId_fkey" FOREIGN KEY ("referredByMemberId") REFERENCES "Member" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
-- evoPasswordHash -> passwordHash: mesmo valor, so o nome da coluna muda
-- (o Prisma trata rename como "coluna nova" por padrao, por isso o SELECT
-- precisa mapear explicitamente, senao perderia a senha de todo mundo).
INSERT INTO "new_Member" ("active", "appearInRanking", "birthDate", "cpf", "createdAt", "email", "evoMemberId", "favoriteSpotNumber", "fitcoinsBalance", "id", "name", "passwordHash", "phone", "photoUrl", "referralCode", "referredByMemberId", "unitId", "updatedAt") SELECT "active", "appearInRanking", "birthDate", "cpf", "createdAt", "email", "evoMemberId", "favoriteSpotNumber", "fitcoinsBalance", "id", "name", "evoPasswordHash", "phone", "photoUrl", "referralCode", "referredByMemberId", "unitId", "updatedAt" FROM "Member";
DROP TABLE "Member";
ALTER TABLE "new_Member" RENAME TO "Member";
CREATE UNIQUE INDEX "Member_evoMemberId_key" ON "Member"("evoMemberId");
CREATE UNIQUE INDEX "Member_email_key" ON "Member"("email");
CREATE UNIQUE INDEX "Member_referralCode_key" ON "Member"("referralCode");
CREATE INDEX "Member_unitId_idx" ON "Member"("unitId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "SignupVerification_email_key" ON "SignupVerification"("email");

