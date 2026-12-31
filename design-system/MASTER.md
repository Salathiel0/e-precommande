# Règles visuelles : le portant et le bissap

Une boutique de quartier élégante : des vêtements suspendus, beaucoup de blanc, une seule couleur forte. La photo domine, l'interface s'efface.

## Couleurs (variables CSS, `client/src/index.css`)

| Rôle | Variable | Clair | Sombre |
|---|---|---|---|
| Fond | `--background` | #FFFFFF | #000000 |
| Surface | `--surface` | #F5F1F4 | #141114 |
| Texte | `--foreground` | #22101A | #F7F0F3 |
| Texte secondaire | `--muted-foreground` | #6A5761 | #B9A8B0 |
| Principal, boutons | `--primary` | #7A1039 | #F29AB8 |
| Texte sur principal | `--primary-foreground` | #FFFFFF | #22101A |
| Couleur du site : liens, portant, repères | `--brand` | #7A1039 | #F29AB8 |
| Rose voilé | `--veil` | #F3D3DE | #3A1526 |
| Succès, prête | `--success` | #1E5B47 | #7CC7A6 |
| En attente | `--warning` | #8A4B00 | #F0B45A |
| Erreur, annulée | `--destructive` | #B3261E | #FF9A8F |
| Bordure de champ | `--input` | #8C7A84 | #7D6B75 |
| Marque de graphique | `--chart` | #A63A63 | #C95F86 |

- Aucun code couleur dans un composant. Uniquement les classes Tailwind reliées aux variables.
- `ShopSettings.siteColor` remplace `--brand` (et `--veil`, dérivé). `buttonColor` remplace `--primary`. `lib/color.ts` ajuste la teinte au thème et choisit le texte clair ou foncé.
- `--chart` : teinte du bissap éclaircie, car #7A1039 et #F29AB8 sortent de la plage de luminosité vérifiée pour des barres.

## Typographie
- Titres : Bricolage Grotesque, large et serré (`font-stretch` 100 %, `letter-spacing` -0.03em, interligne 0.95 à 1.05).
- Texte : Figtree, 16 px minimum. Prix en chiffres alignés (`tabular-nums`). Polices hébergées dans le projet.
- Pas de surtitre en majuscules au-dessus des sections.

## Formes et rythme
- Photos 4:5, angles droits. Boutons et champs : rayon 4 px, hauteur 44 px minimum (48 px pour l'action principale).
- Ombre : panneaux flottants uniquement. Les cartes n'ont ni ombre, ni cadre.
- Espace entre sections : 80 px sur téléphone, 128 px sur ordinateur (`.section`).
- Admin : espace réduit, filets fins, tableaux qui deviennent des fiches sous 768 px.

## Élément signature : le portant
Jusqu'à cinq articles phares accrochés à une tringle fine, trois visibles à la fois. Le portant avance seul toutes les 4 secondes ; on glisse, on clique ou on utilise les flèches ; l'article choisi avance, se balance une fois, et son nom, son prix et son bouton changent. Seul moment spectaculaire du site.

## Article et panier
- Cœur des favoris : carré blanc (fond du thème) de 36 px dans une zone de 44 px, en haut à droite de la photo. Plein et couleur de marque une fois choisi.
- Sous le bouton d'achat : date de disponibilité si la boutique l'a donnée, paiement, puis question WhatsApp. Une ligne et une icône chacun, sans cadre.
- Confirmation : la cliente reste sur « Précommande enregistrée » ; WhatsApp s'ouvre à part depuis cette page. Le bouton WhatsApp reste l'action principale tant que le message n'est pas parti par l'API. Le code de remise (4 chiffres) est affiché sur fond rose voilé. Le bon (page et image) reprend la tringle bissap et les photos en 4:5.
- Toujours une date (« vers le lundi 28 décembre »), jamais « sous 7 jours ».
- Le guide des tailles ne contient que les mesures saisies par la boutique.

## Mouvement
150 à 300 ms, en réponse à une action. Deux exceptions sur l'accueil : le portant avance seul d'un cintre à l'autre (`hooks/autoplay.ts`), et « Par quoi commencer ? » défile en continu, à la file (`components/StartStrip.tsx`). Tous deux ont un bouton pause et s'arrêtent au toucher, au survol, au clavier et hors écran. Avec `prefers-reduced-motion`, le portant change en fondu et la bande ne défile pas. Pas d'apparition au défilement. `prefers-reduced-motion` coupe les déplacements.

## Graphiques
Une seule série, une seule teinte, un seul axe. Barres de 24 px maximum, sommet arrondi à 4 px, grille discrète, infobulle, et tableau équivalent accessible.

## Ton
Vouvoiement, phrases courtes, verbes précis. Une erreur dit comment la corriger. Un écran vide propose une action.

## Interdits
Dégradés, emojis comme icônes, surtitres en majuscules, cartes arrondies à ombre grise, sections identiques, fondus au défilement, faux texte, faux témoignages.
