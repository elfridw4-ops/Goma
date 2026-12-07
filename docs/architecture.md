# Architecture Technique — Goma (Delano Collection)

## Vue d'Ensemble
Goma est une marketplace full-stack combinant une interface React 19 + TypeScript + Tailwind CSS v4 (PWA installable avec cache hors-ligne) avec un backend Express (`server.ts`) en local et des fonctions serverless Vercel (`/api/*`) en production. La persistance métier, les transactions de stock et le contrôle d'accès (RBAC) reposent sur Firebase Authentication et Cloud Firestore (`persistentLocalCache`) protégés par `firestore.rules`.

```
Navigateur (React 19 / PWA Workbox / SDK Firebase + persistentLocalCache)
   ├── Firestore Direct (Règles RBAC) : products, shops, reviews, orders (tx atomique), payouts, wishlists, dressing, users/private
   ├── /api/uploads/product-image     -> Auth Bearer Firebase + compression WebP <= 110 Ko -> /uploads/products/
   ├── /api/fedapay/checkout          -> Auth Bearer Firebase + FedaPay REST v1
   ├── /api/orders/verify             -> Auth Bearer Firebase + FedaPay Transaction lookup
   ├── /api/webhooks/fedapay          -> Signature HMAC-SHA256 (x-fedapay-signature)
   ├── /api/notifications/order-conf. -> Auth Bearer Firebase + Resend API
   └── /sitemap.xml & /api/render     -> SEO dynamique + Open Graph par produit
```

## Structure du Projet

| Chemin | Rôle | Responsabilité | Ce qui casse s'il disparaît |
|---|---|---|---|
| `/src/App.tsx` | Routeur SPA & État global | Routage URL (`/`, `/market`, `/market/catalogue`, `/market/shop/:id`, etc.), listeners Firebase Auth/Firestore, checkout, panier, 404 produit | Toute la navigation et la coordination entre vues cessent |
| `/src/types/marketplace.ts` | Modèles TypeScript | Définit `Product`, `ProductColor` (23 teintes), `Shop`, `OrderConfirmation`, `DressingProfile`, `UserSession`, `PayoutRequest` | Erreurs de compilation TypeScript globales |
| `/src/lib/firebase.ts` | Initialisation Firebase | Initialise `app`, `auth`, `db` avec `persistentLocalCache` + `persistentMultipleTabManager` + `testConnection` | Perte de connexion à Firestore, cache offline et Google Sign-In |
| `/src/services/firestoreMarketplace.ts` | Couche données Firestore | CRUD complet, transactions atomiques de commande, sync favoris & `dressing`, modération admin | Impossibilité de lire/écrire dans Firestore |
| `/src/services/marketplaceStorage.ts` | Stockage local résilient | Panier navigateur, favoris invités et préférences locales hors-connexion | Perte du panier au rafraîchissement |
| `/src/utils/marketplaceLogic.ts` | Règles métier pures | Calcul frais livraison/retrait, filtrage multi-critères (`?color=`, `?size=`, `?near=`, `?dist=`), panier, URL search state | Erreurs de calcul et échec des tests unitaires |
| `/src/utils/catalogHelpers.ts` | Moteurs commerciaux & couleurs | `PRODUCT_COLORS` (23 teintes), `getColorSwatchStyle`, `deriveProductColor`, `normalizeProduct`, `isProductNewArrival` (< 14j), `computeBestSellers` | Dysfonctionnement Nouveautés, Meilleures ventes & couleurs |
| `/src/utils/colorDetection.ts` | Détection couleur `<canvas>` | Analyse pixel RGBA en pondérant ×3 la zone centrale, détection `Multicolore` si `>= 3` teintes chromatiques majeures | Fin de la suggestion auto couleur à l'upload vendeur |
| `/src/utils/geoDistance.ts` | Proximité Bénin (Haversine) | Quartiers Bénin + calcul distance km vers boutiques / points relais | Tri et filtre « Près de chez moi » inopérants |
| `/src/utils/ogMeta.ts` | Résolveur SEO / Open Graph | Résout titre, description et image absolue pour chaque route et variante `?img=` | Aperçus sociaux génériques/cassés et build `api/_ogMeta.mjs` en échec |
| `/src/utils/imageUpload.ts` | Compression & upload client | Compresse WebP stricte (`<= 110 Ko`), extrait LQIP 20px, suggère couleur via `colorDetection.ts` et poste vers `/api/uploads/product-image` | Upload photo vendeur impossible |
| `/src/utils/imageOptimization.ts` & `src/components/ResilientImage.tsx` | Images progressives WebP | Résout `/optimized/images/*-{400,800,1200}.webp` + LQIP + shimmer `.goma-skeleton-shimmer` | Dégradation des images et chargement sans squelette |
| `/src/data/catalog.ts` | Catalogue de référence | 32 articles initiaux (couleurs explicites) + 3 boutiques vérifiées + chapitres Vitrine & bannières | Catalogue initial vide avant seed Firestore |
| `/src/components/vitrine/*` & `HeroSection.tsx` & `ScrollytellingSection.tsx` | Vitrine `/` | En-tête vitrine, Hero, `#univers`, parcours `#parcours`, `#boutiques`, pied de page conversion | Page d'accueil vitrine inaccessible |
| `/src/components/market/MarketHomeView.tsx` | Accueil Marketplace | Carrousel, catégories, Nouveautés (< 14j), Meilleures ventes réelles, 4 liens « Tout voir » | Page d'accueil marketplace indisponible |
| `/src/components/market/MarketCatalogueView.tsx` | Catalogue filtrable | Filtres Neuf/Frip, Nouveautés, segment, tailles, nuancier 23 couleurs, budget FCFA, proximité GPS/quartier, recherche `#market-search`, tri | Parcours catalogue indisponible |
| `/src/components/market/MarketBestSellersView.tsx` | Top 50 Meilleures Ventes | 9 périodes + plage personnalisée, bascule Qté / CA FCFA, évolution N-1, état vide propre | Page `/market/meilleures-ventes` absente |
| `/src/components/market/ProductDetailView.tsx` | Fiche produit (PDP) | Galerie, pastille couleur, `ProductSharePanel`, simulateur Livraison/Retrait 0 F, alertes réappro, avis vérifiés | Fiches articles inaccessibles |
| `/src/components/market/MarketCartView.tsx` | Panier & Checkout | Mode Livraison vs Retrait 0 F, validation, transaction atomique, QR code retrait & lien FedaPay | Passage de commande impossible |
| `/src/components/market/MarketLoginView.tsx` | Connexion Google | Authentification Firebase Google Sign-In avec persistance et gestion d'erreurs | Impossible de s'authentifier |
| `/src/components/market/MarketAccountView.tsx` | Espace Client « Mon Dressing » | Favoris (invité + sync), tailles préférées, alertes stock, récemment vus, Profil privé APDP, Commandes (annuler/litige), Devenir Vendeur | Gestion de compte & Dressing indisponibles |
| `/src/components/market/MarketVendorView.tsx` | Espace Vendeur | KPIs, CRUD articles + multi-photos WebP + couleur auto-détectée ou manuelle + stock réel, expéditions, retraits Mobile Money | Gestion boutique vendeur impossible |
| `/src/components/market/MarketAdminView.tsx` | Console Admin / Super Admin | Modération boutiques, produits, avis, commandes, retraits, rôles et journal d'audit | Modération et administration bloquées |
| `/src/components/pwa/*` | Composants PWA | `OfflineIndicator`, `PWABanner`, `PWAInstallButton` | Perte des contrôles d'installation et statut réseau |
| `/server.ts` | Serveur Express | Sert les endpoints `/api/*`, raw webhook HMAC, `/sitemap.xml`, uploads `/uploads/products/` et Vite middlewares | Serveur local `npm run dev` et `npm run start` cassés |
| `/api/*.ts` | Fonctions Serverless Vercel | Endpoints autonomes pour Vercel (`render.ts`, `fedapay/*`, `uploads/*`, `notifications/*`, `assistant.ts` en HTTP `410`) | API en production Vercel inopérante |
| `/firestore.rules` | Règles de sécurité Firestore | Contrôle RBAC, validation de schémas (dont 23 couleurs produit et collection `dressing`) et intégrité des transactions | Faille critique de sécurité base de données |

## Flux Applicatifs & API
- **Checkout atomique** : `MarketCartView` -> `App.handleCompleteOrder` -> `firebaseMarketplaceService.placeAtomicOrder` (`runTransaction`: vérifie stock & statut puis décrémente et crée `orders/{id}`) -> optionnel `POST /api/fedapay/checkout` -> non-bloquant `POST /api/notifications/order-confirmation`.
- **Upload d'image & Détection couleur** : Sélection fichier -> `compressAndUploadProductImageWithMeta` (`<canvas>` WebP `<= 110 Ko` + LQIP 20px + échantillon `64×64` via `detectDominantColorFromRgba`) -> pré-remplissage intelligent de `#v-color` dans `MarketVendorView` -> `POST /api/uploads/product-image` (Bearer `<Firebase ID Token>` -> écriture `public/uploads/products/` ou repli DataURL compressé).

## Systèmes Spécialisés
- **Système de paiement** : FedaPay REST v1 (`sandbox` ou `live`) + vérification de signature webhook HMAC-SHA256 via `crypto.timingSafeEqual`.
- **Système de notifications** : Resend REST API avec échappement HTML strict sur les données utilisateur.
- **PWA & Cache Offline** : Service Worker `vite-plugin-pwa` (Workbox précache jusqu'à 6 MiB, runtime caching `StaleWhileRevalidate` images `/src/assets/`, `/optimized/`, `/uploads/` jusqu'à 300 entrées / 30 jours) couplé à Firestore `persistentLocalCache`.
