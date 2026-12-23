-- Rappels de retrait : date d'envoi du rappel de la veille et de celui du jour même.
ALTER TABLE "Order" ADD COLUMN "reminderEveAt" DATETIME;
ALTER TABLE "Order" ADD COLUMN "reminderDayAt" DATETIME;
CREATE INDEX "Order_mode_pickupAt_idx" ON "Order"("mode", "pickupAt");
