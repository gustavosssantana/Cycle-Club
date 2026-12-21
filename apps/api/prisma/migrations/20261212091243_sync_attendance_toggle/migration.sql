-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Settings_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Settings" ("automationsEnabled", "cancellationHours", "evoActivityFilterName", "evoContractAllowlist", "id", "missingStudentDays", "pointsPerClass", "reminderHours", "unitId", "updatedAt", "waitlistConfirmMinutes") SELECT "automationsEnabled", "cancellationHours", "evoActivityFilterName", "evoContractAllowlist", "id", "missingStudentDays", "pointsPerClass", "reminderHours", "unitId", "updatedAt", "waitlistConfirmMinutes" FROM "Settings";
DROP TABLE "Settings";
ALTER TABLE "new_Settings" RENAME TO "Settings";
CREATE UNIQUE INDEX "Settings_unitId_key" ON "Settings"("unitId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

