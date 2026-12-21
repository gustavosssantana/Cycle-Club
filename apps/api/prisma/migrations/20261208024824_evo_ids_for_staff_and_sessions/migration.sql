/*
  Warnings:

  - Made the column `evoConfigurationId` on table `ClassSession` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `evoEmployeeId` to the `StaffUser` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ClassSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "evoConfigurationId" INTEGER NOT NULL,
    "activityId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "substituteTeacherId" TEXT,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME NOT NULL,
    "capacity" INTEGER NOT NULL,
    "room" TEXT,
    "theme" TEXT,
    "playlistUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'AGENDADA',
    "cancelReason" TEXT,
    "isSpecialEvent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ClassSession_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ClassSession_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ClassSession_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "StaffUser" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ClassSession_substituteTeacherId_fkey" FOREIGN KEY ("substituteTeacherId") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ClassSession" ("activityId", "cancelReason", "capacity", "createdAt", "endsAt", "evoConfigurationId", "id", "isSpecialEvent", "playlistUrl", "room", "startsAt", "status", "substituteTeacherId", "teacherId", "theme", "unitId", "updatedAt") SELECT "activityId", "cancelReason", "capacity", "createdAt", "endsAt", "evoConfigurationId", "id", "isSpecialEvent", "playlistUrl", "room", "startsAt", "status", "substituteTeacherId", "teacherId", "theme", "unitId", "updatedAt" FROM "ClassSession";
DROP TABLE "ClassSession";
ALTER TABLE "new_ClassSession" RENAME TO "ClassSession";
CREATE UNIQUE INDEX "ClassSession_evoConfigurationId_key" ON "ClassSession"("evoConfigurationId");
CREATE INDEX "ClassSession_unitId_startsAt_idx" ON "ClassSession"("unitId", "startsAt");
CREATE INDEX "ClassSession_teacherId_startsAt_idx" ON "ClassSession"("teacherId", "startsAt");
CREATE TABLE "new_StaffUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unitId" TEXT NOT NULL,
    "evoEmployeeId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StaffUser_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_StaffUser" ("active", "createdAt", "email", "id", "name", "passwordHash", "role", "unitId", "updatedAt") SELECT "active", "createdAt", "email", "id", "name", "passwordHash", "role", "unitId", "updatedAt" FROM "StaffUser";
DROP TABLE "StaffUser";
ALTER TABLE "new_StaffUser" RENAME TO "StaffUser";
CREATE UNIQUE INDEX "StaffUser_evoEmployeeId_key" ON "StaffUser"("evoEmployeeId");
CREATE UNIQUE INDEX "StaffUser_email_key" ON "StaffUser"("email");
CREATE INDEX "StaffUser_unitId_idx" ON "StaffUser"("unitId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
