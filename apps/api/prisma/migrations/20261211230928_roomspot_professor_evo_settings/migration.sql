-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RoomSpot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "row" INTEGER NOT NULL,
    "col" INTEGER NOT NULL,
    "isProfessorSpot" BOOLEAN NOT NULL DEFAULT false,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "inMaintenance" BOOLEAN NOT NULL DEFAULT false,
    "maintenanceReason" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RoomSpot_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_RoomSpot" ("col", "id", "inMaintenance", "maintenanceReason", "number", "row", "unitId", "updatedAt") SELECT "col", "id", "inMaintenance", "maintenanceReason", "number", "row", "unitId", "updatedAt" FROM "RoomSpot";
DROP TABLE "RoomSpot";
ALTER TABLE "new_RoomSpot" RENAME TO "RoomSpot";
CREATE INDEX "RoomSpot_unitId_idx" ON "RoomSpot"("unitId");
CREATE UNIQUE INDEX "RoomSpot_unitId_number_key" ON "RoomSpot"("unitId", "number");
CREATE TABLE "new_Settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "cancellationHours" INTEGER NOT NULL DEFAULT 2,
    "pointsPerClass" INTEGER NOT NULL DEFAULT 10,
    "missingStudentDays" INTEGER NOT NULL DEFAULT 15,
    "reminderHours" INTEGER NOT NULL DEFAULT 2,
    "waitlistConfirmMinutes" INTEGER NOT NULL DEFAULT 30,
    "automationsEnabled" TEXT NOT NULL DEFAULT '{}',
    "evoActivityFilterName" TEXT,
    "evoContractAllowlist" TEXT NOT NULL DEFAULT '[]',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Settings_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Settings" ("automationsEnabled", "cancellationHours", "id", "missingStudentDays", "pointsPerClass", "reminderHours", "unitId", "updatedAt", "waitlistConfirmMinutes") SELECT "automationsEnabled", "cancellationHours", "id", "missingStudentDays", "pointsPerClass", "reminderHours", "unitId", "updatedAt", "waitlistConfirmMinutes" FROM "Settings";
DROP TABLE "Settings";
ALTER TABLE "new_Settings" RENAME TO "Settings";
CREATE UNIQUE INDEX "Settings_unitId_key" ON "Settings"("unitId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
