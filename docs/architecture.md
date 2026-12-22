# Architecture Technique — Goma (Delano Collection)

## Vue d'Ensemble
Goma est une marketplace full-stack découplée associant un frontend **React 19 + TypeScript + Vite 8 + Tailwind CSS v4** (PWA installable hors-ligne, hébergée sur **Vercel**) à un backend **Node.js >= 22 LTS / Express + Zod** conteneurisé par **Docker** (hébergé sur **Railway**). La persistance transactionnelle, le RBAC 6 rôles (`visitor`, `buyer`, `vendor`, `relay_operator`, `admin`, `super_admin` + matrice dynamique `0..5`) et les requêtes spatiales Bénin reposent sur **PostgreSQL 16 + PostGIS** (**Supabase**), accélérés par **Upstash Redis** (cache catalogue & matrice RBAC, rate-limiting, révocation JWT `jti`, verrouillage anti-force-brute et idempotence FedaPay), avec authentification hybride **Supabase Auth (Google OAuth) / JWT HS256 autonome** et mode repli mémoire transparent lorsque `DATABASE_URL` est absente en prévisualisation.

```text
Navigateur (React 19 / PWA Workbox / Supabase Auth + apiClient JWT en mémoire JS)
   ├── GET  /api/banners, /api/products, /api/products/early-access, /api/shops, /api/relay-points/nearby
   │        -> Validation Zod -> Cache Redis (Upstash) -> PostgreSQL 16 + PostGIS (ST_DWithin / ST_Distance)
   ├── POST /api/auth/register, /api/auth/login, /api/auth/logout, GET /api/users/me/export, POST /api/users/me/anonymize
   │        -> Lockout force-brute 423 -> scryptSync -> JWT HS256 + JTI révocable (ou Supabase JWT)
   ├── POST /api/orders & POST /api/relay/scan
   │        -> Transaction SQL PostgreSQL (SELECT ... FOR UPDATE) -> Décrément stock + QR HMAC usage unique + Fidélité + Audit chaîné SHA-256
   ├── /api/vendor/*, /api/relay/* & /api/admin/*
   │        -> Moteur RBAC (`backend/services/rbac.ts`), contrôle anti-IDOR, minimisation PII, matrice Admin dynamique 0..5
   ├── /api/uploads/product-image     -> Auth Bearer + Zod + compression WebP <= 110 Ko -> /uploads/products/
   ├── /api/fedapay/checkout          -> Idempotence Redis + FedaPay REST v1
   ├── /api/orders/verify             -> Auth Bearer + FedaPay Transaction lookup
   ├── /api/webhooks/fedapay          -> Signature HMAC-SHA256 (x-fedapay-signature) + Idempotence Redis
   ├── /api/notifications/*           -> Auth Bearer + Resend API (email) / Africa's Talking (SMS)
   └── /sitemap.xml & /api/render     -> SEO dynamique + Open Graph par produit (Vercel)
```

## Structure du Projet

| Chemin | Rôle | Responsabilité | Ce qui casse s'il disparaît |
|---|---|---|---|
| `/Dockerfile`, `/.dockerignore`, `/docker-compose.yml` | Conteneurisation Node 22 & PostGIS local | Build multi-stage `node:22-alpine` pour Railway et pile PostgreSQL 16 + PostGIS locale | Déploiement Docker Railway et environnement DB local impossibles |
| `/db/migrations/0001_init_postgis.sql`, `/db/migrations/0002_rbac_v1_matrix.sql` & `/db/seed.ts` | Schéma SQL PostGIS + RBAC V1 & Seed | Extensions `postgis`/`pgcrypto`, tables métiers, `admin_action_permissions`, `confusion_reports`, `subscriptions`, `loyalty_ledger`, `banners`, index `GIST`, RLS | Schéma relationnel RBAC V1 et données initiales absents |
| `/backend/config/env.ts` | Configuration serveur validée | Validation Zod des variables d'environnement et configuration CORS/JWT/Supabase/Redis | Démarrage serveur sans validation centralisée |
| `/backend/schemas/apiSchemas.ts` | Contrats Zod complets | Schémas stricts Auth, filtres catalogue/PostGIS, commandes atomiques, signalements, scan QR, matrice `0..5`, vendeur et admin | Absence de validation serveur sur les endpoints REST |
| `/backend/services/rbac.ts` | Moteur RBAC V1 & Crypto pur | Matrice `0..5` héritée, anti-IDOR produit/commande, minimisation PII, signature QR HMAC, calcul solde vendeur, SHA-256 chaîné | Contrôles d'habilitation et minimisation PII inactifs |
| `/backend/services/db.ts` & `/backend/services/previewStore.ts` | Couche PostgreSQL `pg` & repli preview | Pool PostgreSQL SSL, transactions `withPgTransaction`, constructeurs SQL PostGIS paramétrés et store mémoire si `DATABASE_URL` absente | Accès base de données et transactions atomiques rompus |
| `/backend/services/redis.ts` & `/backend/middleware/rateLimit.ts` | Cache, Rate-Limit, JTI & Idempotence | Client Upstash Redis + repli TTL mémoire pour catalogue, verrouillage `423`, révocation `jti`, plafond sessions et verrous webhook/paiement | Dégradation performances, perte anti-force-brute et anti-rejeu |
| `/backend/middleware/auth.ts` | Authentification Hybride & RBAC | Hachage `scryptSync`, JWT HS256 `jose` + `jti`, vérification JWT Supabase Auth, `requireAuth` / `requireRole` / `requireAdminAction` | Sécurité des endpoints authentifiés et RBAC rompue |
| `/backend/routes/marketplace.ts` | Routeur REST Marketplace | Endpoints `/api/auth/*`, `/api/users/me/*`, `/api/banners`, `/api/products*`, `/api/orders*`, `/api/relay/*`, `/api/vendor/*`, `/api/admin/*` | Toute l'API métier devient inopérante |
| `/server.ts` | Serveur Express unifié | Monte `helmet`, CORS, webhook raw FedaPay HMAC, `/api/health`, `createMarketplaceRouter()`, notifications, sitemap et Vite/dist | Serveur Express local et conteneur Docker Railway inopérants |
| `/src/lib/supabase.ts` | Client Supabase Auth | Initialisation optionnelle `@supabase/supabase-js` pour Google OAuth côté navigateur | Connexion OAuth Google via Supabase désactivée |
| `/src/services/apiClient.ts` | Client HTTP REST & Jeton | Conserve le JWT autonome strictement en mémoire JS (zéro `localStorage`), cible `VITE_API_URL` ou `/api` | Plus aucune communication navigateur <-> backend Express |
| `/src/services/marketplaceService.ts` | Couche métier frontend | Remplace Firestore côté UI : sessions, catalogue, points relais, favoris, Dressing, commandes, vendeur et admin via `/api/*` | Écrans Marketplace privés d'appels API |
| `/src/App.tsx` | Routeur SPA & État global | Routage URL (`/`, `/market`, `/market/catalogue`, `/market/shop/:id`, etc.), hydration Auth, checkout, panier, 404 produit | Toute la navigation et la coordination entre vues cessent |
| `/src/types/marketplace.ts` | Modèles TypeScript | Définit `Product`, `ProductColor` (23 teintes), `Shop`, `OrderConfirmation`, `DressingProfile`, `UserSession`, `PayoutRequest` | Erreurs de compilation TypeScript globales |
| `/src/services/marketplaceStorage.ts` | Stockage local résilient | Panier navigateur, favoris invités et cache local hors-connexion | Perte du panier ou du mode offline |
| `/src/utils/marketplaceLogic.ts` | Règles métier pures | Calcul frais livraison/retrait, filtrage multi-critères (`?color=`, `?size=`, `?near=`, `?dist=`), panier, URL search state | Erreurs de calcul et échec des tests unitaires |
| `/src/utils/catalogHelpers.ts` & `/src/utils/colorDetection.ts` | Moteurs commerciaux & couleurs | 23 teintes (`PRODUCT_COLORS`), Nouveautés (< 14j), Meilleures ventes réelles, détection pixel `<canvas>` | Dysfonctionnement Nouveautés, Meilleures ventes & couleurs |
| `/src/utils/geoDistance.ts` | Proximité Bénin (Haversine) | Quartiers Bénin + repli distance km client quand hors-ligne | Tri « Près de chez moi » hors-ligne inopérant |
| `/src/utils/ogMeta.ts` & `/api/render.ts` | Résolveur SEO / Open Graph | Résout titre, description et image absolue pour chaque route et variante `?img=` sur Vercel | Aperçus sociaux cassés |
| `/src/utils/imageUpload.ts` & `/src/utils/imageOptimization.ts` | Images WebP & compression | Compresse WebP stricte (`<= 110 Ko`), extrait LQIP 20px, poste vers `/api/uploads/product-image` | Upload photo vendeur et rendu progressif impossibles |
| `/src/components/market/*` & `/src/components/vitrine/*` & `/src/components/pwa/*` | Vues UI Vitrine, Marketplace & PWA | Parcours complet Acheteur, Mon Dressing, Login dual (Email/MDP + Google Supabase), Vendeur, Admin et PWA offline | Interface utilisateur inaccessible |

## Flux Applicatifs & API
- **Checkout atomique SQL** : `MarketCartView` -> `App.handleCompleteOrder` -> `marketplaceService.placeAtomicOrder` -> `POST /api/orders` (validation `PlaceOrderSchema` -> transaction SQL `SELECT ... FOR UPDATE` vérifiant stock et statut, décrémentant `stock_count`, insérant `orders` + `order_items` + `audit_logs`, invalidant le cache Redis) -> optionnel `POST /api/fedapay/checkout` (verrou idempotence Redis) -> non-bloquant `POST /api/notifications/order-confirmation`.
- **Proximité Géographique PostGIS** : `GET /api/relay-points/nearby?lat=...&lng=...&radiusKm=...` et `GET /api/products?lat=...&lng=...&dist=...` exécutent `ST_DWithin` et `ST_Distance` sur colonnes `GEOGRAPHY(Point, 4326)` indexées `GIST` dans Supabase/PostgreSQL (avec repli Haversine en mode preview mémoire).
- **Upload d'image & Détection couleur** : Sélection fichier -> `compressAndUploadProductImageWithMeta` (`<canvas>` WebP `<= 110 Ko` + LQIP 20px + échantillon `64×64` via `detectDominantColorFromRgba`) -> pré-remplissage intelligent de `#v-color` -> `POST /api/uploads/product-image` (Bearer JWT Supabase ou autonome -> écriture `public/uploads/products/`).

## Systèmes Spécialisés
- **Paiement FedaPay & Idempotence** : FedaPay REST v1 (`sandbox` ou `live`), signature webhook HMAC-SHA256 via `crypto.timingSafeEqual` et verrou d'idempotence Redis (`SET NX EX`) anti-double traitement.
- **Notifications E-mail & SMS** : Resend REST API (échappement HTML strict) et Africa's Talking SMS (`/api/notifications/order-sms`) avec mode preview sans erreur si clés absentes.
- **PWA & Cache Offline** : Service Worker `vite-plugin-pwa` (Workbox précache `<= 6 MiB`, runtime caching `StaleWhileRevalidate` images jusqu'à 300 entrées / 30 jours) couplé au cache local résilient `marketplaceStorage`.
