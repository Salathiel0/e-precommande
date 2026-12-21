-- Champs facultatifs : les données existantes ne changent pas.
ALTER TABLE "Product" ADD COLUMN "prepDays" INTEGER;
ALTER TABLE "Order" ADD COLUMN "readyOn" DATETIME;
ALTER TABLE "ShopSettings" ADD COLUMN "sizeGuide" TEXT NOT NULL DEFAULT '[]';
