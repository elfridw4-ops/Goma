# Architecture Technique — Goma (Delano Collection)

## Vue d'Ensemble
Goma est une marketplace full-stack combinant une interface React 19 + TypeScript + Tailwind CSS v4 (installable en PWA) avec un backend Express (`server.ts`) en local et des fonctions serverless Vercel (`/api/*`) en production. La persistance métier, les transactions de stock et le contrôle d'accès (RBAC) reposent sur Firebase Authentication et Cloud Firestore protégés par `firestore.rules`.

```
Navigateur (React 19 / PWA / SDK Firebase)
   ├── Firestore Direct (Règles RBAC) : products, shops, reviews, orders (tx atomique), payouts, wishlists, users/private
   ├── /api/assistant                 -> Google GenAI (gemini-4-hydrogen)
   ├── /api/uploads/product-image     -> Auth Bearer Firebase + validation magic-bytes + compression
   ├── /api/fedapay/checkout          -> Auth Bearer Firebase + FedaPay REST v1
   ├── /api/orders/verify             -> Auth Bearer Firebase + FedaPay Transaction lookup
   ├── /api/webhooks/fedapay          -> Signature HMAC-SHA256 (x-fedapay-signature)
   ├── /api/notifications/order-conf. -> Auth Bearer Firebase + Resend API
   └── /sitemap.xml & /api/render     -> SEO dynamique + Open Graph par produit
```

## Structure du Projet

| Chemin | Rôle | Responsabilité | Ce qui casse s'il disparaît |
|---|---|---|---|
| `/src/App.tsx` | Routeur SPA & État global | Routage URL, listeners Firebase Auth/Firestore, checkout, panier, 404 produit | Toute la navigation et la coordination entre vues cessent |
| `/src/types/marketplace.ts` | Modèles TypeScript | Définit `Product`, `Shop`, `OrderConfirmation`, `UserSession`, `UserRole`, `PayoutRequest` | Erreurs de compilation TypeScript globales |
| `/src/lib/firebase.ts` | Initialisation Firebase | Initialise `app`, `auth`, `db` sur la base nommée + `testConnection` | Perte de connexion à Firestore et Google Sign-In |
| `/src/services/firestoreMarketplace.ts` | Couche données Firestore | CRUD complet, transactions atomiques de commande, sync favoris, modération admin | Impossibilité de lire/écrire dans Firestore |
| `/src/services/marketplaceStorage.ts` | Stockage local minimal | Panier navigateur et favoris hors-connexion avant connexion | Perte du panier au rafraîchissement |
| `/src/utils/marketplaceLogic.ts` | Règles métier pures | Calcul frais livraison/retrait, validations formulaires, panier, URL search state | Erreurs de calcul et échec des tests unitaires |
| `/src/utils/catalogHelpers.ts` | Moteurs commerciaux purs | `normalizeProduct`, `isProductNewArrival` (< 14j), `computeBestSellers`, décrémentation stock | Dysfonctionnement Nouveautés & Meilleures ventes |
| `/src/utils/ogMeta.ts` | Résolveur SEO / Open Graph | Résout titre, description et image absolue pour chaque route et variante `?img=` | Aperçus sociaux génériques/cassés et build `api/_ogMeta.mjs` en échec |
| `/src/utils/imageUpload.ts` | Compression & upload client | Compresse WebP/JPEG (< 960px) et poste avec Bearer Token vers `/api/uploads/product-image` | Upload photo vendeur impossible |
| `/src/data/catalog.ts` | Catalogue de référence | 32 articles initiaux + 3 boutiques vérifiées + bannières | Catalogue initial vide avant seed Firestore |
| `/src/components/market/MarketHomeView.tsx` | Accueil Marketplace | Carrousel, catégories, Nouveautés (< 14j), Meilleures ventes réelles, 4 liens « Tout voir » | Page d'accueil marketplace indisponible |
| `/src/components/market/MarketCatalogueView.tsx` | Catalogue filtrable | Filtres Neuf/Frip, Nouveautés, segment, recherche focalisable (`#market-search`), tri | Parcours catalogue indisponible |
| `/src/components/market/MarketBestSellersView.tsx` | Top 50 Meilleures Ventes | 9 périodes + plage personnalisée, bascule Qté / CA FCFA, évolution N-1, état vide propre | Page `/market/meilleures-ventes` absente |
| `/src/components/market/ProductDetailView.tsx` | Fiche produit (PDP) | Galerie, partage URL exacte, simulateur Livraison/Retrait 0 F, avis vérifiés | Fiches articles inaccessibles |
| `/src/components/market/MarketCartView.tsx` | Panier & Checkout | Mode Livraison vs Retrait 0 F, validation, transaction atomique & lien FedaPay | Passage de commande impossible |
| `/src/components/market/MarketLoginView.tsx` | Connexion Google | Authentification Firebase Google Sign-In avec persistance et gestion d'erreurs | Impossible de s'authentifier |
| `/src/components/market/MarketAccountView.tsx` | Espace Client | Favoris (invité + sync), Profil privé APDP, Commandes (annuler/litige), Devenir Vendeur | Gestion de compte indisponible |
| `/src/components/market/MarketVendorView.tsx` | Espace Vendeur | KPIs, CRUD articles + multi-photos + stock réel, expéditions, retraits Mobile Money | Gestion boutique vendeur impossible |
| `/src/components/market/MarketAdminView.tsx` | Console Admin / Super Admin | Modération boutiques, produits, avis, commandes, retraits, rôles et journal d'audit | Modération et administration bloquées |
| `/src/components/market/MarketAiView.tsx` | Studio Assistant IA | Conseiller acheteur + mise en vente IA protégée par RBAC vendeur | Assistant IA et raccourci publication inaccessibles |
| `/server.ts` | Serveur Express | Sert les endpoints `/api/*`, raw webhook HMAC, `/sitemap.xml` et Vite middlewares | Serveur local `npm run dev` et `npm run start` cassés |
| `/api/*.ts` | Fonctions Serverless Vercel | Endpoints autonomes pour Vercel (`render.ts`, `assistant.ts`, `fedapay/*`, `uploads/*`, `notifications/*`) | API en production Vercel inopérante |
| `/firestore.rules` | Règles de sécurité Firestore | Contrôle RBAC, validation de schémas et intégrité des transactions | Faille critique de sécurité base de données |

## Flux Applicatifs & API
- **Checkout atomique** : `MarketCartView` -> `App.handleCompleteOrder` -> `firebaseMarketplaceService.placeAtomicOrder` (`runTransaction`: vérifie stock & statut puis décrémente et crée `orders/{id}`) -> optionnel `POST /api/fedapay/checkout` -> non-bloquant `POST /api/notifications/order-confirmation`.
- **Upload d'image** : Sélection fichier -> `compressAndUploadProductImage` -> `POST /api/uploads/product-image` (Authorization: Bearer `<Firebase ID Token>` -> validation taille/magic-bytes -> écriture sécurisée `public/uploads/products/` ou repli data URL compressé sur disque lecture seule).

## Systèmes Spécialisés
- **Système IA** : SDK `@google/genai` appelant impérativement `gemini-4-hydrogen` côté serveur (`/api/assistant.ts` et `server.ts`), recevant l'intégralité du catalogue publié en stock.
- **Système de paiement** : FedaPay REST v1 (`sandbox` ou `live`) + vérification de signature webhook HMAC-SHA256 via `crypto.timingSafeEqual`.
- **Système de notifications** : Resend REST API avec échappement HTML strict sur les données utilisateur.
