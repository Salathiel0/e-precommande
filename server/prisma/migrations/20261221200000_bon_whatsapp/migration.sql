-- Lien secret du bon de précommande, et date d'envoi automatique à la boutique.
ALTER TABLE "Order" ADD COLUMN "token" TEXT;
ALTER TABLE "Order" ADD COLUMN "whatsappSentAt" DATETIME;
CREATE UNIQUE INDEX "Order_token_key" ON "Order"("token");
