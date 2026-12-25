# Transfert de Projet — Goma — Delano Collection

**Dernière mise à jour :** 24/12/2026

---

## Résumé Exécutif

**Goma — Delano Collection** est une marketplace de mode (pièces neuves d'atelier et friperie 1er choix) conçue pour le Bénin, adossée à une PWA `fullscreen` à mise à jour instantanée et une architecture découplée **React 19 / Vite 8 (Vercel)** + **Node.js >= 22 LTS / Express + Zod conteneurisé Docker (Railway)** + **PostgreSQL 16 + PostGIS (Supabase)** + **Upstash Redis**. L'application gère 6 rôles (`visitor`, `buyer`, `vendor`, `relay_operator`, `admin`, `super_admin`), l'authentification hybride **Supabase Auth (Google OAuth) & JWT HS256 autonome** (avec comptes de test multi-rôles en prévisualisation staging/dev), les transactions SQL atomiques anti-survente, le paiement FedaPay Mobile Money / paiement à la remise, des règles de livraison configurables par boutique, un nuancier produit multicolore à 23 teintes avec détection pixel `<canvas>`, et le partage social Open Graph dynamique.

---

## Fonctionnalités Principales (Production-Ready)

- **Catalogue, Vitrine Publique Boutique & Devenir Vendeur** (`/`, `/market`, `/market/catalogue`, `/market/shop/:shopId`, `/market/become-seller`) : page publique dédiée à la présentation de chaque boutique (`/market/shop/:shopId`), page éditoriale *Devenir vendeur* (`/market/become-seller`), bascule Neuf/Frip, recherche instantanée (`#market-search`), filtres repliés par défaut à l'arrivée sur le catalogue, 32 produits initiaux WebP optimisés (`400/800/1200px` + LQIP), nuancier 23 teintes, catégories personnalisables vendeur et proximité géographique Bénin (PostGIS `ST_DWithin`/`ST_Distance` + repli Haversine).
- **Fiches Produit & Partage Social OG** (`/market/product/:id`) : carrousel multi-images, pastille couleur, conditions de livraison propres à la boutique du produit (`formatShopDeliverySummary`), `ProductSharePanel`, avis clients, suivi de disponibilité réservé aux utilisateurs connectés et page 404 dédiée.
- **Classement Meilleures Ventes Réel** (`/market/meilleures-ventes`) : agrégation directe sur les commandes valides avec 9 fenêtres temporelles, bascule Quantité / CA FCFA, Top 50, delta N-1 et état vide strict.
- **Panier & Checkout Atomique SQL** (`/market/cart`) : calcul des frais de livraison et seuils de gratuité par boutique (`calculateCartTotals` + `0003_shop_delivery_rules.sql`), Retrait en boutique/point relais (`0 F`) masquant l'étape paiement en ligne, grille paiement compacte 2×2, QR code retrait, décrémentation atomique SQL `SELECT ... FOR UPDATE`, hook FedaPay avec idempotence Redis et notifications e-mail/SMS.
- **Authentification Hybride & RBAC 6 Rôles** (`visitor`, `buyer`, `vendor`, `relay_operator`, `admin`, `super_admin`) : inscription/connexion sans scroll vertical (`/market/login`, Email + Mot de passe `scryptSync` + `timingSafeEqual` + JWT HS256 en mémoire JS + accès rapide aux comptes de test en staging/dev) + Google OAuth optionnel via Supabase Auth, journalisation `audit_logs` chaînée SHA-256.
- **Espaces Client, Vendeur & Admin** (`/market/account`, `/market/vendor`, `/admin`) : Mon Dressing filtré selon le rôle (galerie Favoris 2 colonnes avec ajout panier rapide et dock flottant, aperçu détaillé de commande `OrderPreviewModal`, support & règles légales `SupportLegalSheet`), studio vendeur complet (paramètres livraison `PATCH /api/vendor/shop`, catégories personnalisées, upload WebP + retraits) et console admin.

---

## Fonctionnalités Secondaires & Retraits V1

- **PWA Fullscreen & Mises à Jour Instantanées** : Service Worker Workbox (`vite-plugin-pwa`, `skipWaiting: true`, `clientsClaim: true`, précache `<= 6 MiB`, cache images `StaleWhileRevalidate` 300 entrées / 30j), en-têtes zéro-cache (`no-cache, no-store, must-revalidate`) sur HTML/SW/API dans `server.ts`, `api/render.ts` et `vercel.json`, purge des anciens caches dev `goma-vite-dev-modules` et rechargement sécurisé sur `controllerchange` (`src/utils/swUpdateLogic.ts`), plus `OfflineIndicator`, `PWABanner` et `PWAInstallButton`.
- **Upload d'Images Authentifié** (`/api/uploads/product-image`) : compression WebP stricte client (`<= 110 Ko`), suggestion automatique de couleur dominante via `colorDetection.ts` et stockage `/uploads/products/`.
- **Assistant IA retiré en V1** : `/market/assistant` redirige vers `/market` et `POST /api/assistant` retourne HTTP `410`.

---

## Fonctionnalités Incomplètes / Prérequis Déploiement

- **Stockage média persistant sur Railway/Vercel** : En production conteneurisée, configurer un volume persistant `/app/public/uploads/products` sur Railway ou connecter un bucket objet (Supabase Storage / S3) pour conserver les uploads vendeurs entre redéploiements Docker.
- **Validation transaction FedaPay Live Bénin** : Implémentée avec signature HMAC-SHA256 et idempotence Redis, à activer sur Railway dès réception des clés `FEDAPAY_SECRET_KEY` et `FEDAPAY_WEBHOOK_SECRET` Live.

---

## Intégrations & APIs

| Service | Usage | Fichier clé | Clé requise ? |
|---|---|---|---|
| **Supabase (PostgreSQL 16 + PostGIS + Auth)** | Base SQL relationnelle & spatiale, RLS, OAuth Google | `db/migrations/0001_init_postgis.sql`, `backend/services/db.ts`, `src/lib/supabase.ts` | Oui en prod (`DATABASE_URL`, `SUPABASE_*`) — repli mémoire preview si absente |
| **Upstash Redis** | Cache catalogue, rate-limiting API et verrous d'idempotence | `backend/services/redis.ts`, `backend/middleware/rateLimit.ts` | Recommandée (`UPSTASH_REDIS_REST_*`) — repli mémoire si absente |
| **FedaPay REST v1** | Encaissement MTN Mobile Money, Moov Money, Carte XOF + Webhooks HMAC | `api/fedapay/checkout.ts`, `api/webhooks/fedapay.ts` | Oui en prod (`FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`) |
| **Resend & Africa's Talking** | E-mails et SMS transactionnels de confirmation | `api/notifications/order-confirmation.ts`, `server.ts` | Optionnelle (`RESEND_API_KEY`, `AFRICASTALKING_*`) |

---

## Dépendances Critiques

| Dépendance | Version | Rôle | Alternative |
|---|---|---|---|
| `react` / `react-dom` | `^19.0.1` | Interface SPA / PWA | Standard React |
| `express` / `zod` / `helmet` / `cors` | `^4.21.2` / `^4.6.7` | Serveur API, validation schémas et durcissement HTTP | Fastify / Hono |
| `pg` | `^8.23.1` | Pool PostgreSQL 16 + requêtes spatiales PostGIS paramétrées | Drizzle ORM |
| `@upstash/redis` | `^1.41.1` | Cache distribué, rate-limit et idempotence | Redis standard (`ioredis`) |
| `@supabase/supabase-js` & `jose` | `^2.120.1` / `^6.3.1` | Google OAuth Supabase et signature/vérification JWT HS256 | Auth0 / Keycloak |
| `vite-plugin-pwa` | `^2.0.0` | Service Worker offline Workbox | Service worker manuel |

---

## Points d'Attention

1. **Amorçage Base PostgreSQL + Super Admin** : Exécuter `/db/migrations/0001_init_postgis.sql` puis `npm run db:seed` contre `DATABASE_URL` pour créer les tables, les index spatiaux `GIST`, les boutiques, les points relais, les 32 produits initiaux et le compte `super_admin` (`gil412615@gmail.com`).
2. **Séparation stricte des secrets** : Ne jamais préfixer `DATABASE_URL`, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `UPSTASH_REDIS_REST_TOKEN` ou `FEDAPAY_SECRET_KEY` par `VITE_`.
3. **Configuration Cross-Origin Vercel <-> Railway** : Définir `VITE_API_URL` sur Vercel avec l'URL HTTPS Railway exacte, et inclure l'URL Vercel exacte dans `CORS_ORIGIN` sur Railway.
4. **Découplage Charte vs Produits** : La charte *Argile & Moutarde* (Mode Clair par défaut) régit uniquement l'UI ; la contrainte SQL `CHECK` sur `products.color` accepte les **23 couleurs produits** (incluant `Multicolore`).
