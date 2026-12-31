-- Code à 4 chiffres que la cliente donne au livreur ou en boutique pour récupérer sa précommande.
ALTER TABLE "Order" ADD COLUMN "code" TEXT NOT NULL DEFAULT '';
-- Les précommandes déjà enregistrées reçoivent aussi un code.
UPDATE "Order" SET "code" = printf('%04d', abs(random()) % 10000) WHERE "code" = '';
