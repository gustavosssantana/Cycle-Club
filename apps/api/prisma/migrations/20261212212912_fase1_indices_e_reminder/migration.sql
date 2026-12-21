-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "reminderSentAt" DATETIME;

-- CreateIndex
CREATE INDEX "MemberMembership_active_endDate_idx" ON "MemberMembership"("active", "endDate");

-- CreateIndex
CREATE INDEX "Sale_status_nextPollAt_idx" ON "Sale"("status", "nextPollAt");

-- CreateIndex
CREATE INDEX "Sale_status_paidAt_idx" ON "Sale"("status", "paidAt");

-- CreateIndex
CREATE INDEX "WaitlistEntry_status_respondsBy_idx" ON "WaitlistEntry"("status", "respondsBy");

