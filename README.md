# Site de précommande

Boutique en ligne de vêtements pour femmes, sans paiement en ligne : la cliente envoie sa précommande, la boutique la reçoit dans son espace et sur WhatsApp.

React, Vite, Tailwind et Radix côté site. Express, Prisma et SQLite côté serveur. Aucun service payant.

## Installer sur Windows

1. Installez [Node.js](https://nodejs.org) version 22.22 ou plus récente (choisissez « LTS »), puis redémarrez le terminal.
2. Ouvrez PowerShell dans le dossier du projet.
3. Installez les outils : `npm install`
4. Préparez le site : `npm run setup`. Cette commande crée le fichier `.env` avec des secrets propres à votre machine, la base de données et le compte administrateur.
5. Ajoutez les articles d'exemple si vous le souhaitez : `npm run demo:add`
6. Construisez le site : `npm run build`
7. Lancez-le : `npm start`, puis ouvrez http://localhost:4000

Pour modifier le code avec mise à jour instantanée : `npm run dev`, puis http://localhost:5173.

Si PowerShell refuse `npm`, écrivez `npm.cmd` à la place.

## À compléter dans « Ma boutique »

Nom, slogan, présentation, logo, numéro WhatsApp, adresse, lien Google Maps, horaires à confirmer, réseaux sociaux. Tant qu'une information manque, le site l'affiche entre crochets et le tableau de bord la rappelle. Les mentions légales (`client/src/pages/Misc.tsx`) attendent aussi l'éditeur et l'hébergeur.

Sans numéro WhatsApp, les précommandes arrivent bien dans l'espace admin, mais WhatsApp ne s'ouvre pas chez la cliente.

## Envoi des précommandes sur WhatsApp

1. La cliente appuie sur « Envoyer la précommande » : elle est enregistrée et apparaît tout de suite dans l’espace boutique.
2. WhatsApp s’ouvre dans la conversation de la boutique, message court déjà écrit. La cliente appuie sur Envoyer.
3. Le message contient le lien du bon (`/bon/…`), une page et une image avec les photos des articles. Ce lien est secret et ne montre ni numéro, ni adresse, ni message. WhatsApp n’affiche l’aperçu en image que si le site est en ligne et `PUBLIC_URL` juste.
4. Quand la boutique change le statut, le bouton WhatsApp de la fiche prépare le message correspondant pour la cliente.

### Envoi automatique du bon en photo (facultatif)

Le site envoie lui-même la photo du bon sur le WhatsApp de la boutique, sans lien et sans geste de la cliente. Il faut l’API WhatsApp Business de Meta, qui peut être payante, et un numéro d’envoi différent de celui de la boutique.

1. Sur [developers.facebook.com/apps](https://developers.facebook.com/apps), créez une application avec le cas d’usage « Connect with customers through WhatsApp ».
2. Dans **API Setup**, prenez le numéro de test ou ajoutez votre numéro d’envoi. Copiez son **Phone number ID** (pas le numéro lui-même) dans `WHATSAPP_PHONE_ID`. Avec le numéro de test, ajoutez aussi le WhatsApp de la boutique dans le champ **To**.
3. Dans [Business Settings](https://business.facebook.com/latest/settings), **System users** : créez un utilisateur, donnez-lui l’application et le compte WhatsApp, puis **Generate token** avec `business_management`, `whatsapp_business_messaging` et `whatsapp_business_management`. Copiez le jeton dans `WHATSAPP_TOKEN`. S’il a une date de fin, notez-la : l’envoi s’arrête ce jour-là. Le jeton de la page API Setup expire vite, il ne sert qu’à un essai.
4. Depuis le WhatsApp de la boutique, écrivez « Bonjour » au numéro d’envoi, puis lancez `npm run whatsapp:test` : le dernier bon arrive en photo.
5. Dans WhatsApp Manager, créez un modèle : nom `nouvelle_precommande`, catégorie **Utility**, langue **French**, en-tête **Image**, et ce texte :

   ```
   Nouvelle précommande {{1}}.
   Cliente : {{2}}
   Mode : {{3}}
   Total : {{4}}. Le bon est en photo.
   ```

   Exemples à donner : `PC-2027-0001` ; `Awa Koné, +2250700000000` ; `Retrait samedi 9 janvier à 10:30` ; `33 000 FCFA`.
6. Une fois le modèle approuvé, écrivez `nouvelle_precommande` dans `WHATSAPP_TEMPLATE`, redémarrez le site et relancez `npm run whatsapp:test`.

Chez Render, ces valeurs se mettent dans **Environment**, pas dans `.env`.

Tant que l’une des trois valeurs manque, le site garde l’envoi par la cliente. Le modèle est obligatoire : sans lui, Meta ne livre que si la boutique a écrit au numéro d’envoi dans les dernières 24 heures. Si Meta refuse un envoi, la cliente retrouve le bouton WhatsApp. Si Meta l’accepte puis ne le livre pas, le site ne le sait pas : l’espace boutique reste la référence.


Deux réglages facultatifs rassurent les clientes :
- **Ma boutique, Guide des tailles** : les mesures de chaque taille, en centimètres. Elles s'affichent sur les articles qui ont des tailles.
- **Articles, Délai de préparation** : le nombre de jours. La cliente voit une date estimée et ne peut pas choisir un retrait plus tôt.

## Mettre à jour une installation existante
```
npm run backup
npm run db:deploy
npm run db:generate
npm run build
```
Puis relancer `npm start`. Les photos déjà enregistrées reçoivent leur version de 600 px au premier démarrage.

## Commandes

| Commande | Effet |
| --- | --- |
| `npm run dev` | Site et serveur, avec mise à jour instantanée |
| `npm run build` puis `npm start` | Version finale, sur le port 4000 |
| `npm test` | Tests du serveur |
| `npm run typecheck` | Vérifie le code |
| `npm run i18n:check` | Vérifie que les 4 langues sont complètes |
| `npm run demo:add` / `npm run demo:clear` | Ajoute ou efface les exemples (articles, photos, clientes, précommandes) |
| `npm run admin:reset` | Remet le compte admin aux valeurs de `.env` |
| `npm run backup` | Copie la base et les photos dans `backups/` |

`demo:clear` ne touche pas à vos propres articles. Un article d'exemple précommandé par une vraie cliente est conservé.

## Variables de `.env`

| Variable | Rôle |
| --- | --- |
| `PORT` | Port du serveur |
| `PUBLIC_URL` | Adresse publique, sans barre finale. En `https://`, les cookies deviennent sécurisés |
| `CORS_ORIGINS` | Adresses autorisées à appeler l'API |
| `DATABASE_URL` | Emplacement de la base |
| `UPLOAD_DIR` | Dossier des photos (vide : `server/uploads`) |
| `JWT_SECRET` | Signe les connexions. Le changer déconnecte tout le monde |
| `ADMIN_WHATSAPP`, `ADMIN_PASSWORD` | Compte administrateur |
| `VAPID_*` | Clés des notifications. Les changer oblige les clientes à les réactiver |
| `TRUST_PROXY` | `1` chez la plupart des hébergeurs, `0` en local |

`.env` n'est jamais envoyé sur Git.

## Sauvegarder et restaurer

`npm run backup` fonctionne serveur allumé. Copiez ensuite le dossier `backups/` sur une clé USB ou un espace en ligne. Pour restaurer : arrêtez le serveur, remettez `data.db` dans `server/prisma/` et les photos dans `server/uploads/`.

## Mettre en ligne

La base et les photos sont des fichiers : il faut un hébergeur avec **disque persistant** (petit VPS, ou offre avec volume). Sur un hébergeur sans disque persistant, tout serait effacé à chaque mise à jour ; il faudrait alors passer à PostgreSQL et à un stockage d'images externe.

1. Envoyez le projet, puis `npm install` et `npm run setup`.
2. Dans `.env` : `PUBLIC_URL=https://votre-adresse`, `CORS_ORIGINS` identique, `TRUST_PROXY=1`, et `DATABASE_URL` et `UPLOAD_DIR` sur le disque persistant.
3. `npm run db:deploy`, `npm run build`, `npm start`.
4. Activez HTTPS : les notifications téléphone et l'installation du site l'exigent.
5. Programmez `npm run backup` chaque jour.

### Sur Render

`render.yaml` décrit tout le site : construction, démarrage, disque de 1 Go monté sur `/var/data` (base et photos), variables d'environnement. Il faut l'offre **Starter** : l'offre gratuite n'a pas de disque (tout serait effacé) et s'endort sans visite (les rappels ne partiraient pas).

1. Sur [dashboard.render.com](https://dashboard.render.com) : **New > Blueprint**, puis choisissez ce dépôt.
2. Remplissez les valeurs demandées : `PUBLIC_URL` et `CORS_ORIGINS` (`https://e-precommande.onrender.com`, ou votre domaine), `ADMIN_WHATSAPP`, `ADMIN_PASSWORD` (12 caractères minimum), `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY` (`cd server && npx web-push generate-vapid-keys`), `VAPID_SUBJECT` (`mailto:votre@email`). `JWT_SECRET` est créé par Render.
3. **Apply**. Chaque envoi sur `main` redéploie le site ; les migrations passent au démarrage.

## Photos d'exemple

Photos libres de droits de [Pexels](https://www.pexels.com/license/), à remplacer par les vôtres :

- https://www.pexels.com/photo/14924700/
- https://www.pexels.com/photo/16408820/
- https://www.pexels.com/photo/17793935/
- https://www.pexels.com/photo/18958581/
- https://www.pexels.com/photo/20370167/
- https://www.pexels.com/photo/22707257/
- https://www.pexels.com/photo/22707258/
- https://www.pexels.com/photo/2395921/
- https://www.pexels.com/photo/30246242/
- https://www.pexels.com/photo/31714349/
- https://www.pexels.com/photo/31719213/
- https://www.pexels.com/photo/31843409/
- https://www.pexels.com/photo/32160349/
- https://www.pexels.com/photo/32408044/
- https://www.pexels.com/photo/32945568/
- https://www.pexels.com/photo/32985706/
- https://www.pexels.com/photo/34169432/
- https://www.pexels.com/photo/34230551/
- https://www.pexels.com/photo/34363124/
- https://www.pexels.com/photo/35741388/
- https://www.pexels.com/photo/35773806/
- https://www.pexels.com/photo/37435696/
- https://www.pexels.com/photo/37616473/
- https://www.pexels.com/photo/38153206/
- https://www.pexels.com/photo/38153209/
- https://www.pexels.com/photo/40469239/
- https://www.pexels.com/photo/40469240/
- https://www.pexels.com/photo/41065501/
- https://www.pexels.com/photo/4120181/
- https://www.pexels.com/photo/4171767/
- https://www.pexels.com/photo/5418892/
- https://www.pexels.com/photo/5468320/
- https://www.pexels.com/photo/6144467/
- https://www.pexels.com/photo/7203459/
- https://www.pexels.com/photo/8386652/
- https://www.pexels.com/photo/8498329/
- https://www.pexels.com/photo/9927051/

Structure des cartes article inspirée de [21st.dev, product-card](https://21st.dev/@deltacomponents/components/product-card).
