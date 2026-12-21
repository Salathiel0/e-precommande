# Site de précommande : règles du projet

Lire `design-system/MASTER.md` avant tout changement d'interface.

## Commandes
`npm run dev` (site 5173, API 4000), `npm run build && npm start` (tout sur 4000), `npm test`, `npm run typecheck`, `npm run demo:add`, `npm run demo:clear`, `npm run backup`.

## Structure
- `client/src` : `pages` (client), `features/admin` (chargé à part), `components`, `layouts`, `hooks`, `lib`, `i18n`.
- `server/src` : `routes` (HTTP et validation), `services` (logique métier), `middlewares`, `schemas`, `lib`.

## Règles
- La logique métier vit dans `server/src/services`. Le serveur recalcule prix et totaux ; le navigateur n'envoie que des identifiants, tailles et quantités.
- Montants : entiers FCFA. Statuts : texte, définis dans `server/src/lib/domain.ts`.
- Chaque route valide son entrée avec Zod. Chaque route `/api/admin` passe par `requireAdmin`.
- Une cliente ne lit que ses données : toujours filtrer par `userId`.
- Un article déjà précommandé est archivé, jamais effacé.
- Fuseau : Africa/Abidjan (UTC+0 toute l'année).
- Tous les textes sont dans `client/src/i18n/*.json`, en 4 langues. Erreurs serveur : un code, traduit côté client (`errors.CODE`).
- WhatsApp passe uniquement par `server/src/services/whatsapp.ts`.
- Prisma reste en version 7 : la 8 est une préversion au format de configuration différent.
- Ne jamais inventer adresse, numéro ou témoignage. Une information manquante s'affiche comme « à compléter ».
- Secrets uniquement dans `.env`.
