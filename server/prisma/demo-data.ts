export const CATEGORIES = [
  { name: 'Robes', photo: '9927051' }, { name: 'Ensembles', photo: '22707258' }, { name: 'Boubous et kaftans', photo: '40469239' },
  { name: 'Jupes', photo: '41065501' }, { name: 'Tailleurs', photo: '16408820' }, { name: 'Hauts et combinaisons', photo: '31719213' },
]
/** Délais d'exemple, en jours, pour montrer la date de disponibilité. Les autres catégories n'en ont pas. */
export const PREP_DAYS: Record<string, number> = { Ensembles: 7, 'Boubous et kaftans': 10, Tailleurs: 10 }
type P = { name: string; category: string; price: number; photos: string[]; sizes: string[]; description: string; featured?: boolean }
const S = ['S', 'M', 'L', 'XL'], T = ['36', '38', '40', '42', '44']
export const PRODUCTS: P[] = [
  { name: 'Robe bustier Bissap', category: 'Robes', price: 28000, photos: ['38153209', '38153206'], sizes: S, featured: true, description: 'Robe longue près du corps, bustier droit et taille marquée. La couleur rappelle le bissap bien infusé. À porter pour un dîner ou une cérémonie.' },
  { name: 'Ensemble wax Éventail', category: 'Ensembles', price: 32000, photos: ['22707258', '22707257'], sizes: S, featured: true, description: 'Haut court à manches ballon et jupe crayon, dans un wax bleu à grands éventails. Les deux pièces se portent aussi séparément.' },
  { name: 'Kaftan Corail', category: 'Boubous et kaftans', price: 35000, photos: ['34363124'], sizes: [], featured: true, description: 'Kaftan ample à motifs clairs sur fond corail, avec encolure travaillée. Taille unique, coupe fluide.' },
  { name: 'Robe corolle Émeraude', category: 'Robes', price: 30000, photos: ['9927051'], sizes: S, description: 'Épaules dégagées, taille cintrée et jupe en voile qui suit le mouvement. Longueur aux genoux.' },
  { name: 'Robe fourreau Piment', category: 'Robes', price: 18000, photos: ['14924700'], sizes: S, description: 'Robe mi-longue en maille extensible, à fines bretelles. Simple à porter, de jour comme de soir.' },
  { name: 'Robe de soirée Minuit', category: 'Robes', price: 42000, photos: ['35773806'], sizes: T, description: 'Robe longue drapée à la taille, manches en dentelle. Elle couvre les épaules et allonge la silhouette.' },
  { name: 'Robe longue Ébène', category: 'Robes', price: 34000, photos: ['32160349'], sizes: S, description: 'Encolure large sur les épaules, manches longues et ligne droite jusqu’au sol.' },
  { name: 'Robe longue Palmes', category: 'Robes', price: 26000, photos: ['4171767'], sizes: S, description: 'Grand motif végétal noir et blanc, manches longues, taille ceinturée. Le tissu est léger et bouge bien.' },
  { name: 'Robe cintrée Deux Tons', category: 'Robes', price: 22000, photos: ['30246242'], sizes: T, description: 'Découpes contrastées qui dessinent la taille. Convient au bureau comme à une sortie.' },
  { name: 'Robe wax Améthyste', category: 'Robes', price: 24000, photos: ['34169432'], sizes: S, description: 'Wax violet, empiècement sombre au centre et manches volantées. Le foulard assorti est compris.' },
  { name: 'Robe droite Soleil', category: 'Robes', price: 20000, photos: ['20370167'], sizes: ['L', 'XL', 'XXL', '3XL'], description: 'Robe droite en wax graphique, manches courtes. Une coupe généreuse, pensée pour les grandes tailles.' },
  { name: 'Robe longue Lagune', category: 'Robes', price: 27000, photos: ['32945568'], sizes: S, featured: true, description: 'Wax turquoise à médaillons, coupe droite et longue, manches trois-quarts.' },
  { name: 'Ensemble Akwaba', category: 'Ensembles', price: 38000, photos: ['2395921'], sizes: ['M', 'L', 'XL', 'XXL'], description: 'Haut court aux épaules dégagées et jupe longue fendue, en wax jaune d’or. Fait pour les fêtes.' },
  { name: 'Ensemble corolle Virgule', category: 'Ensembles', price: 29000, photos: ['5468320'], sizes: S, description: 'Haut court et jupe évasée aux genoux, imprimé blanc et prune. Le tissu garde bien sa forme.' },
  { name: 'Ensemble pagne Fuchsia', category: 'Ensembles', price: 33000, photos: ['37435696'], sizes: T, description: 'Haut brodé fuchsia et jupe longue en pagne à carreaux. Tenue de cérémonie ou de bureau.' },
  { name: 'Ensemble Feuillage', category: 'Ensembles', price: 31000, photos: ['37616473'], sizes: S, description: 'Haut à manches volantées et jupe ajustée, wax bordeaux et sable. Foulard assorti compris.' },
  { name: 'Boubou Hibiscus', category: 'Boubous et kaftans', price: 40000, photos: ['40469239', '40469240'], sizes: [], description: 'Grand boubou en voile imprimé de fleurs roses, avec foulard assorti. Taille unique.' },
  { name: 'Boubou Ambre', category: 'Boubous et kaftans', price: 45000, photos: ['18958581'], sizes: [], description: 'Tissu satiné teint à la main, aux tons d’ambre et de feu, encolure brodée. Taille unique.' },
  { name: 'Kaftan Velours Nuit', category: 'Boubous et kaftans', price: 48000, photos: ['32985706'], sizes: [], featured: true, description: 'Velours bleu nuit brodé de grandes fleurs corail. Une pièce pour les grandes occasions. Taille unique.' },
  { name: 'Jupe plissée Braise', category: 'Jupes', price: 17000, photos: ['41065501'], sizes: T, description: 'Jupe longue finement plissée, imprimé orange et brun. Taille élastique confortable.' },
  { name: 'Jupe volantée Fuchsia', category: 'Jupes', price: 14000, photos: ['31843409', '32408044'], sizes: S, description: 'Jupe courte à volants superposés, avec ceinture assortie.' },
  { name: 'Jupe fendue Denim', category: 'Jupes', price: 16000, photos: ['17793935'], sizes: T, description: 'Jean bleu souple, coupe droite et fente devant pour marcher librement.' },
  { name: 'Jupe longue Constellation', category: 'Jupes', price: 19000, photos: ['34230551'], sizes: S, description: 'Jupe évasée jusqu’au sol, petits motifs clairs sur fond noir.' },
  { name: 'Tailleur Rose Poudré', category: 'Tailleurs', price: 45000, photos: ['16408820'], sizes: T, description: 'Veste droite à poches plaquées et pantalon coupe droite. Vendu en deux pièces.' },
  { name: 'Tailleur Ocre', category: 'Tailleurs', price: 47000, photos: ['8498329'], sizes: T, description: 'Veste croisée et pantalon ample, couleur moutarde. Doublure légère, adaptée à la chaleur.' },
  { name: 'Tailleur Rose Thé', category: 'Tailleurs', price: 43000, photos: ['7203459'], sizes: T, description: 'Veste souple et pantalon large taille haute. Un tailleur facile à porter toute la journée.' },
  { name: 'Combinaison Cocody', category: 'Hauts et combinaisons', price: 23000, photos: ['6144467'], sizes: S, description: 'Combinaison jupe-culotte imprimée, encolure croisée et taille nouée.' },
  { name: 'Chemisier plissé Coton', category: 'Hauts et combinaisons', price: 13000, photos: ['31719213', '31714349'], sizes: S, description: 'Chemisier blanc à col montant, fins plis sur le devant et manches amples.' },
  { name: 'Chemise cintrée Blanche', category: 'Hauts et combinaisons', price: 11000, photos: ['4120181'], sizes: T, description: 'La chemise blanche de tous les jours, cintrée à la taille, poignets boutonnés.' },
]
export const SHOP_PHOTOS = ['35741388', '8386652', '5418892']
export const CLIENTS = ['Awa', 'Mariam', 'Fatou', 'Aïcha', 'Adjoua', 'Akissi', 'Bintou', 'Clarisse', 'Estelle', 'Grâce', 'Kadi', 'Naomie', 'Rokia', 'Yasmine']
export const PLACES = ['Cocody', 'Yopougon', 'Marcory', 'Plateau', 'Treichville', 'Koumassi', 'Abobo', 'Bingerville', 'Grand-Bassam', 'Bouaké']
