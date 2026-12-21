-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Sale" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memberId" TEXT NOT NULL,
    "cartId" TEXT,
    "totalCents" INTEGER NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "couponId" TEXT,
    "pixCopyPaste" TEXT,
    "pixExpiresAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    "evoSaleId" TEXT,
    "nextPollAt" DATETIME,
    "pollAttempts" INTEGER NOT NULL DEFAULT 0,
    "origin" TEXT NOT NULL DEFAULT 'SITE',
    CONSTRAINT "Sale_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Sale_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "Cart" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Sale_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Sale" ("cartId", "couponId", "createdAt", "evoSaleId", "id", "memberId", "nextPollAt", "paidAt", "paymentMethod", "pixCopyPaste", "pixExpiresAt", "pollAttempts", "status", "totalCents") SELECT "cartId", "couponId", "createdAt", "evoSaleId", "id", "memberId", "nextPollAt", "paidAt", "paymentMethod", "pixCopyPaste", "pixExpiresAt", "pollAttempts", "status", "totalCents" FROM "Sale";
DROP TABLE "Sale";
ALTER TABLE "new_Sale" RENAME TO "Sale";
CREATE UNIQUE INDEX "Sale_cartId_key" ON "Sale"("cartId");
CREATE UNIQUE INDEX "Sale_evoSaleId_key" ON "Sale"("evoSaleId");
CREATE INDEX "Sale_memberId_idx" ON "Sale"("memberId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

