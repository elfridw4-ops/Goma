# Goma — Delano Collection

Marketplace béninoise multi-univers dédiée au **Neuf** et à la **Seconde main / Friperie premier choix** (mode, maison & déco, beauté & soin, électronique, sport & loisirs), avec catalogue complet en FCFA, paiement Mobile Money (MTN Money, Moov Money, Carte via FedaPay ou paiement à la remise), expérience PWA hors-ligne et espaces Acheteur (« Mon Dressing ») / Vendeur / Administration.

---

## Aperçu des fonctionnalités

- **Vitrine & Marketplace (`/`, `/market`, `/market/catalogue`, `/market/shop/:shopId`, `/market/become-seller`)** : page dédiée de présentation publique des 4 boutiques vérifiées (`/market/shop/:shopId`), page éditoriale *Devenir vendeur* (`/market/become-seller`), bascule **Neuf / Frip**, catalogue de 38 références variées sur 11 univers (*Homme, Femme, Chaussure, Sacs, Bijoux, Enfant, Accessoires, Maison & Déco, Beauté & Soin, Électronique, Sport & Loisirs* + catégories libres vendeur), tailles/formats, **nuancier multicolore à 23 teintes**, budget FCFA, proximité quartier Bénin / GPS (requêtes spatiales PostGIS `ST_DWithin` / `ST_Distance` et calcul Haversine) et mode **Nouveautés (14 jours)**.
- **Meilleures ventes (`/market/meilleures-ventes`)** : classement Top 50 calculé exclusivement à partir des commandes valides avec filtres temporels, bascule quantité / chiffre d’affaires FCFA et évolution N-1.
- **Fiches produits & Livraison Bénin par vendeur (`/market/product/:id`)** : stock temps réel, frais de livraison et seuil de gratuité **paramétrables par chaque boutique** (`PATCH /api/vendor/shop`, repli `1 000 F` / gratuit dès `25 000 F`), **Retrait gratuit en boutique (`0 F`)**, points relais triés par proximité, avis acheteurs authentifiés, partage social natif (`ProductSharePanel`) et Open Graph dynamique par image (`?img=`).
- **Panier & Paiement atomique (`/market/cart`)** : réservation atomique du stock via transaction SQL PostgreSQL (`SELECT ... FOR UPDATE`), grille de paiement compacte 2×2 masquée lorsque le retrait est sélectionné, règlement à la livraison ou redirection sécurisée FedaPay avec verrous d’idempotence Redis, confirmation non bloquante par e-mail/SMS.
- **Authentification, Mon Dressing & RBAC V1 6 rôles (`/market/login`, `/market/account`, `/market/vendor`, `/admin`)** : authentification hybride **Supabase Auth (Google OAuth) & JWT HS256 autonome** (`scryptSync` + `jose`, jeton en mémoire client, révocation `jti` à la déconnexion, verrouillage progressif anti-force-brute `423 Locked`), comptes de test multi-rôles en prévisualisation staging/dev, navigation Mon Dressing filtrée selon le rôle, galerie **Favoris** en grille portrait 2 colonnes avec ajout panier rapide et dock flottant, export JSON/anonymisation APDP, aperçu de commande, panneau Aide/Support/Lois, tableau de bord vendeur avec **détection pixel `<canvas>` de couleur dominante**, paramétrage livraison boutique, solde disponible réel, onglet Point Relais QR (`relay_operator`) et console d’administration pilotée par une matrice dynamique de niveaux `0` à `5`, journal d’audit chaîné SHA-256 et espace **Rapports financiers** (6 rapports officiels en lecture seule `Africa/Porto-Novo`, masquage PII niveaux `2..5`, exports PDF 1.4 & CSV sécurisés).
- **PWA & Mises à jour instantanées hors-ligne** : Service Worker Workbox (`vite-plugin-pwa`, `skipWaiting: true`, `clientsClaim: true`, précache shell + WebP sans bloat `og/`, `ignoreVary`), en-têtes `no-cache, no-store, must-revalidate` sur le HTML/API/SW et rechargement contrôlé sur `controllerchange` (`swUpdateLogic`) garantissant la propagation immédiate des mises à jour sans rafraîchissements manuels répétés, plus repli cache local (`marketplaceRepository`) et indicateur hors-ligne.

---

## Stack technique

- **Front-end (Vercel)** : React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion, `vite-plugin-pwa`, `@supabase/supabase-js`.
- **Back-end (Docker / Railway)** : Node.js `>= 22 LTS`, Express 4, TypeScript, Zod (`backend/schemas/apiSchemas.ts`), Helmet, CORS allowlistée.
- **Base de données (Supabase)** : PostgreSQL 16 + PostGIS (`pg` natif paramétré, migrations `db/migrations/0001_init_postgis.sql` à `0005_varied_marketplace_catalog.sql`, index spatiaux `GIST`, RLS). Repli mémoire automatique en prévisualisation sans `DATABASE_URL`.
- **Cache, Rate-Limiting & Idempotence (Upstash)** : Redis (`@upstash/redis`) avec repli TTL mémoire locale.
- **Authentification** : Hybride **Supabase Auth** (Google OAuth / JWT vérifié côté serveur) + **JWT HS256 autonome** (`jose`, `scryptSync` + `timingSafeEqual`, révocation `jti` & plafond de sessions concurrentes).
- **Paiements & Notifications** : FedaPay REST v1 (checkout, vérification, webhook HMAC-SHA256), Resend (e-mails) et Africa’s Talking (SMS, optionnel).

---

## Démarrage rapide

### Prérequis
- Node.js `>= 22.0.0`
- npm
- Optionnel en local : Docker (`docker-compose.yml` fournit PostgreSQL 16 + PostGIS prêt à l’emploi)

### Installation et lancement

```bash
npm install
cp .env.example .env
npm run dev
```

L’application démarre sur `http://localhost:3000`.

### Base de données locale (PostgreSQL 16 + PostGIS)

```bash
docker compose up -d
npm run db:seed
```

### Scripts disponibles

| Script | Rôle |
|---|---|
| `npm run dev` | Démarre le serveur Express + middleware Vite sur le port 3000 |
| `npm run lint` | Vérifie le typage TypeScript (`tsc --noEmit`) |
| `npm run build` | Optimise les images WebP + LQIP, génère `api/_ogMeta.mjs`, `dist/` et la PWA |
| `npm run build:server` | Compile le serveur Node.js/Express dans `dist-server/server.mjs` (Docker / Railway) |
| `npm run start` | Démarre l’application Node en production |
| `npm run db:seed` | Applique les migrations SQL PostGIS + RBAC et amorce boutiques, points relais, matrice 0–5 et produits |
| `npm test` | Exécute l’ensemble de la suite unitaire (`tsx --test`) |

### Tests

```bash
npm test
```

---

## Endpoints API principaux

- `GET /api/health` : état du service, runtime Node, connectivité PostgreSQL/PostGIS, Redis et mode Auth.
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/profile` : inscription/connexion JWT autonome (verrouillage force-brute `423`, révocation `jti`), profil APDP.
- `GET /api/users/me/export`, `POST /api/users/me/anonymize`, `GET/POST/DELETE /api/subscriptions*`, `GET /api/loyalty/mine` : portabilité/effacement APDP, abonnement Goma Privilège et points fidélité.
- `GET /api/banners`, `GET /api/products`, `GET /api/products/early-access`, `GET /api/shops`, `GET /api/relay-points/nearby` : bannières publiques, catalogue filtré SQL + ventes privées Privilège et proximité PostGIS (`ST_DWithin` / `ST_Distance`), cachés sous Redis.
- `GET /api/products/:productId/reviews`, `POST /api/products/:productId/reviews` : avis réservés aux acheteurs livrés (`verified_purchase`, max 1 avis/produit).
- `POST /api/wishlist/sync`, `PUT /api/wishlist`, `PUT /api/dressing`, `POST /api/dressing/sync` : synchronisation favoris & profil Mon Dressing.
- `GET /api/orders/mine`, `POST /api/orders`, `PATCH /api/orders/:orderId/fulfillment`, `POST /api/orders/:orderId/reports`, `POST /api/orders/:orderId/mark-paid` : commandes, annulations/litiges anti-IDOR, signalements confusion et décrémentation atomique SQL `FOR UPDATE`.
- `GET /api/relay/orders`, `POST /api/relay/scan` : file Point Relais minimisée et validation à usage unique des QR HMAC (`relay_operator`).
- `POST /api/vendor/apply`, `GET /api/vendor/stats`, `GET /api/vendor/orders`, `GET /api/vendor/reports`, `PATCH /api/reports/:reportId/reply`, `PATCH /api/vendor/shop`, `POST /api/vendor/products`, `PATCH /api/vendor/products/:productId/archive`, `GET /api/vendor/payouts`, `POST /api/vendor/payouts` : gestion boutique vendeur (y compris frais/seuil de livraison par boutique), vérification d’ownership et solde disponible.
- `GET /api/admin/overview`, `GET/PATCH /api/admin/permissions*`, `POST /api/admin/users/:uid/anonymize`, `GET /api/admin/audit-logs/export`, `POST /api/admin/reports/generate`, `POST /api/admin/reports/export-audit`, `GET/POST/PATCH /api/admin/refunds*`, `POST/DELETE /api/admin/banners*`, `PATCH /api/admin/shops/:shopId/status`, `PATCH /api/admin/payouts/:payoutId`, `PATCH /api/admin/users/:uid/status`, `PATCH /api/admin/users/:uid/role`, `PATCH /api/admin/orders/:orderId`, `PATCH /api/admin/products/:productId/reviews/:reviewId` : console RBAC Admin / Super Admin à matrice dynamique `0..5`, rapports administratifs/financiers en lecture seule (masquage PII `<= 1`), registre des remboursements et audit WORM chaîné SHA-256.
- `POST /api/uploads/product-image` : téléversement authentifié d’image produit (WebP/JPEG/PNG `<= 110 Ko`).
- `POST /api/fedapay/checkout`, `POST /api/orders/verify`, `POST /api/webhooks/fedapay` : paiement FedaPay avec idempotence Redis et signature HMAC-SHA256.
- `POST /api/notifications/order-confirmation`, `POST /api/notifications/order-sms` : notifications e-mail Resend et SMS Africa’s Talking.
- `GET /sitemap.xml` : génération dynamique du plan de site SEO.
- *(Retiré en V1)* `POST /api/assistant` et route `/market/assistant` : endpoint répondeur HTTP `410 Gone`, route SPA redirigée vers `/market`.

---

## Documentation détaillée

La documentation technique, graphique et opérationnelle complète est maintenue dans le dossier `docs/` (`charte_graphique.md`, `architecture.md`, `cahier_des_charges.md`, `decisions_log.md`, `tasks_tracking.md`, `deployment_guide.md`, `environment_variables.md`, `seo.md`, `known_limitations.md`, `project_handover.md`, `todo_before_production.md`).
