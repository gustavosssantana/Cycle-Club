-- AlterTable
ALTER TABLE "Member" ADD COLUMN "overallContratoAtivo" BOOLEAN;
ALTER TABLE "Member" ADD COLUMN "overallContratoVerificadoEm" DATETIME;

-- CreateTable
CREATE TABLE "FounderSlot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "memberId" TEXT,
    "saleId" TEXT,
    "nota" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FounderSlot_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FounderSlot_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FounderSlot_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectPhoto_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceCents" INTEGER NOT NULL,
    "credits" INTEGER,
    "durationDays" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "evoMembershipId" INTEGER,
    "priceCentsPreVenda" INTEGER,
    "priceCentsInauguracao" INTEGER,
    "disponivelPreVenda" BOOLEAN NOT NULL DEFAULT true,
    "evoContratoIdPreVenda" TEXT,
    "evoContratoIdInauguracao" TEXT,
    "evoContratoIdRegular" TEXT,
    "code" TEXT,
    "creditRule" TEXT,
    "requiresOverallContract" BOOLEAN NOT NULL DEFAULT false,
    "maxUsosPorCpf" INTEGER,
    CONSTRAINT "Product_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Product" ("active", "credits", "description", "durationDays", "evoMembershipId", "id", "name", "priceCents", "type", "unitId") SELECT "active", "credits", "description", "durationDays", "evoMembershipId", "id", "name", "priceCents", "type", "unitId" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE INDEX "Product_unitId_idx" ON "Product"("unitId");
CREATE UNIQUE INDEX "Product_unitId_code_key" ON "Product"("unitId", "code");
CREATE TABLE "new_Settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "cancellationHours" INTEGER NOT NULL DEFAULT 3,
    "pointsPerClass" INTEGER NOT NULL DEFAULT 10,
    "missingStudentDays" INTEGER NOT NULL DEFAULT 15,
    "reminderHours" INTEGER NOT NULL DEFAULT 2,
    "waitlistConfirmMinutes" INTEGER NOT NULL DEFAULT 30,
    "automationsEnabled" TEXT NOT NULL DEFAULT '{}',
    "evoActivityFilterName" TEXT,
    "evoContractAllowlist" TEXT NOT NULL DEFAULT '[]',
    "syncAttendanceToEvo" BOOLEAN NOT NULL DEFAULT false,
    "inauguracaoEm" DATETIME,
    "precoRegularDesdeEm" DATETIME,
    "founderLimiteIlimitados" INTEGER NOT NULL DEFAULT 60,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Settings_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Settings" ("automationsEnabled", "cancellationHours", "evoActivityFilterName", "evoContractAllowlist", "id", "missingStudentDays", "pointsPerClass", "reminderHours", "syncAttendanceToEvo", "unitId", "updatedAt", "waitlistConfirmMinutes") SELECT "automationsEnabled", "cancellationHours", "evoActivityFilterName", "evoContractAllowlist", "id", "missingStudentDays", "pointsPerClass", "reminderHours", "syncAttendanceToEvo", "unitId", "updatedAt", "waitlistConfirmMinutes" FROM "Settings";
DROP TABLE "Settings";
ALTER TABLE "new_Settings" RENAME TO "Settings";
CREATE UNIQUE INDEX "Settings_unitId_key" ON "Settings"("unitId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "FounderSlot_unitId_idx" ON "FounderSlot"("unitId");

-- CreateIndex
CREATE INDEX "ProjectPhoto_unitId_idx" ON "ProjectPhoto"("unitId");
