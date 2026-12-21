-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SignupVerification" (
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "privacyConsentAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_SignupVerification" ("attempts", "birthDate", "codeHash", "consumedAt", "cpf", "createdAt", "email", "expiresAt", "id", "name", "passwordHash", "phone") SELECT "attempts", "birthDate", "codeHash", "consumedAt", "cpf", "createdAt", "email", "expiresAt", "id", "name", "passwordHash", "phone" FROM "SignupVerification";
DROP TABLE "SignupVerification";
ALTER TABLE "new_SignupVerification" RENAME TO "SignupVerification";
CREATE UNIQUE INDEX "SignupVerification_email_key" ON "SignupVerification"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

