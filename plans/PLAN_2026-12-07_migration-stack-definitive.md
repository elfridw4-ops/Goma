# 📋 Plan d'Action & Arbitrage : Migration vers la Stack Définitive (Node 22 + Express/Zod + PostgreSQL 16/PostGIS + Upstash Redis + Docker)

> **Fichier :** `plans/PLAN_2026-12-07_migration-stack-definitive.md`  
> **Date de génération :** 2026-12-07T14:05:00+01:00  
> **Statut :** `[ ] EN ATTENTE D'ARBITRAGE UTILISATEUR` / `[x] APPROUVÉ` / `[ ] MODIFICATIONS SOUHAITÉES` / `[ ] REJETÉ`  
> **Auteur du plan :** Assistant IA  
> **Décideur :** Utilisateur / Donneur d'ordre  

---

## 1. 🎯 Contexte & Objectif

- **Demande initiale :** Définition officielle de la stack technique cible du projet **Goma — Delano Collection** :
  - **Frontend :** `React >= 18 + TypeScript + Vite` déployé sur **Vercel**
  - **Backend :** `Node.js >= 22 LTS / Express + TypeScript (avec Zod pour validation)` déployé via **conteneurs Docker auto-déployés sur Railway ou Render**
  - **Base de données :** `PostgreSQL 16 (avec extension PostGIS pour géolocalisation)` hébergée sur **Supabase ou Railway**
  - **Cache / Sessions / Rate-limiting :** `Redis` sur **Upstash**
- **Objectif visé :** Préparer et exécuter par lots maîtrisés le découplage entre le Frontend SPA/PWA (Vercel) et l'API Backend conteneurisée (Railway/Render), remplacer ou découpler la couche de persistance Firestore actuelle par un socle relationnel **PostgreSQL 16 + PostGIS** (géolocalisation réelle des boutiques/points relais au Bénin, transactions atomiques SQL, RBAC strict), sécuriser chaque endpoint Express avec **Zod**, intégrer **Upstash Redis** (cache catalogue, idempotence paiements FedaPay, rate-limiting) et livrer le `Dockerfile` multi-stage prêt pour déploiement continu.
- **Périmètre strict :**
  - **Inclus :**
    1. Mise à niveau runtime `Node >= 22.0.0` (`package.json`), ajout des dépendances backend validées (`zod`, `pg` / `drizzle-orm`, `@upstash/redis`, `cors`, `helmet`, etc.).
    2. Architecture & scripts SQL **PostgreSQL 16 + PostGIS** (`CREATE EXTENSION IF NOT EXISTS postgis;`, tables `users`, `shops`, `relay_points`, `products`, `orders`, `order_items`, `reviews`, `payout_requests`, `dressing_profiles`, `audit_logs`, index spatiaux `GIST`).
    3. Backend **Express + TypeScript + Zod** autonome (`server.ts` / `backend/`) avec validation stricte des entrées, requêtes géographiques `ST_DWithin` / `ST_Distance`, transactions SQL `SERIALIZABLE` / `FOR UPDATE` pour le stock, et intégration **Upstash Redis** + **FedaPay HMAC** + **Resend**.
    4. Conteneurisation **Docker** (`Dockerfile` Node 22 Alpine, `.dockerignore`, `docker-compose.yml` local avec Postgres 16 + PostGIS) et configuration **Vercel** (rewrites / `VITE_API_URL` vers Railway/Render + préservation du `/api/render` OG ou proxy).
    5. Couche client API typée remplaçant ou complétant `src/services/firestoreMarketplace.ts` tout en conservant le cache PWA hors-ligne existant.
    6. Mise à jour complète de `README.md`, `.env.example`, `deployment_guide.md` et `docs/*`.
  - **Exclu :** Aucune modification du design *Argile & Moutarde*, du nuancier produit à 23 teintes, ni du comportement PWA hors-ligne existant. Aucune suppression de données Firestore sans sauvegarde préalable.

---

## 2. 🔍 Diagnostic & Preuves (Evidence-First)

- **Fichiers inspectés :**
  - `package.json:L22-47` : Node spécifié à `>=20.0.0`, `express ^4.21.2`, `react ^19.0.1`, `vite ^8.3.0`, dépendances données `firebase ^13.4.0` et `firebase-admin ^14.5.1` ; **absents :** `zod`, client PostgreSQL (`pg` / `drizzle-orm`), client Redis (`@upstash/redis`).
  - `server.ts:L1-120` : Serveur Express actuel couplé au dossier `api/*.ts` (fonctions Vercel) et aux middlewares Vite ; vérification auth via `verifyFirebaseBearerToken` ; **aucune** validation Zod, **aucune** connexion PostgreSQL/PostGIS ni Redis.
  - `src/services/firestoreMarketplace.ts:L1-80` : La totalité du CRUD métier, des transactions stock (`runTransaction`), des avis, des commandes et du profil `Mon Dressing` passe directement du navigateur vers Cloud Firestore.
  - `src/utils/geoDistance.ts:L9-100` : La géolocalisation et les points relais Bénin sont calculés en mémoire via Haversine sur des tableaux statiques (`BENIN_DISTRICTS`, `BENIN_RELAY_POINTS`), sans persistance ni requête spatiale PostGIS.
  - `vercel.json:L1-58` : Routage configuré uniquement pour Vercel Serverless (`/api/render`, `/api/*`). Aucun `Dockerfile` présent à la racine.
- **Divergence constatée :** L'application actuelle repose sur un modèle **Firebase-first + Vercel Serverless** (Node >= 20) alors que la stack définitive exige un modèle **découplé Frontend Vercel / Backend Express+Zod Dockerisé (Node >= 22 LTS) / PostgreSQL 16 + PostGIS (Supabase ou Railway) / Upstash Redis**.

---

## 3. 🛠️ Plan d'Action Détaillé (Chirurgical)

### Étape 1 : Socle Dépendances, Variables d'Environnement & Docker (Node >= 22 LTS)
- **Fichiers ciblés :** `package.json`, `.env.example`, `Dockerfile`, `.dockerignore`, `docker-compose.yml`
- **Modifications envisagées :**
  - Passer `"engines": { "node": ">=22.0.0" }` dans `package.json`.
  - Ajouter les dépendances backend validées (sous réserve d'approbation `§DEPS`) : `zod`, `pg`, `@types/pg`, `drizzle-orm` (ou requêtes SQL paramétrées `pg` strictes), `@upstash/redis`, `cors`, `@types/cors`, `helmet`.
  - Créer `Dockerfile` basé sur `node:22-alpine` (build TypeScript backend + healthcheck `/api/health`) et `docker-compose.yml` (PostgreSQL 16 + PostGIS `postgis/postgis:16-3.4-alpine` pour tests locaux).
  - Mettre à jour `.env.example` avec `DATABASE_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CORS_ORIGIN`, `VITE_API_URL`, `JWT_SECRET` (selon arbitrage Auth).

### Étape 2 : Schéma PostgreSQL 16 + Extension PostGIS
- **Fichier ciblé :** `db/migrations/0001_init_postgis.sql` (ou `src/db/schema.ts` + migrations SQL)
- **Script SQL cible à valider :**
  ```sql
  CREATE EXTENSION IF NOT EXISTS postgis;
  CREATE EXTENSION IF NOT EXISTS pgcrypto;

  -- Tables principales : users, shops (location GEOGRAPHY(Point, 4326)),
  -- relay_points (location GEOGRAPHY(Point, 4326)), products, orders,
  -- order_items, reviews, dressing_profiles, payout_requests, audit_logs
  -- Index GIST sur shops(location) et relay_points(location) pour ST_DWithin / ST_Distance
  ```
- **Raison :** Garantir l'intégrité référentielle, les transactions atomiques de stock (`SELECT ... FOR UPDATE`), l'isolation PII et des calculs de proximité Bénin natifs via PostGIS (`ST_Distance`).

### Étape 3 : Backend Express + TypeScript + Validation Zod + Upstash Redis
- **Fichiers ciblés :** `server.ts`, `backend/schemas/*.ts`, `backend/middleware/*.ts`, `backend/routes/*.ts`, `backend/services/redis.ts`, `backend/services/db.ts`
- **Modifications envisagées :**
  - Schémas **Zod** pour tous les payloads (`CreateProductSchema`, `UpdateProductSchema`, `CreateOrderSchema`, `NearbySearchSchema`, `FedaPayCheckoutSchema`, `ReviewSchema`, `VendorApplicationSchema`, `PayoutRequestSchema`).
  - Client **Upstash Redis** (`@upstash/redis`) pour :
    1. Cache lecture rapide du catalogue publié (`TTL 60s`) avec invalidation sur mutation produit/commande.
    2. Rate-limiting IP/utilisateur sur `/api/fedapay/*`, `/api/auth/*`, `/api/uploads/*`.
    3. Clés d'idempotence paiement et webhooks FedaPay.
  - Endpoints REST complets :
    - `GET /api/products` (avec filtres SQL + tri proximité PostGIS `?lat=&lng=&radiusKm=`)
    - `GET /api/shops` & `GET /api/relay-points/nearby` (`ST_Distance` PostGIS)
    - `POST /api/orders` (transaction atomique PostgreSQL décrémentant `stock_count`)
    - `POST /api/fedapay/checkout`, `POST /api/orders/verify`, `POST /api/webhooks/fedapay` (raw body + HMAC)
    - `GET/PUT /api/dressing`, `POST /api/reviews`, `POST /api/vendor/*`, `GET/PATCH /api/admin/*`

### Étape 4 : Transition Frontend Vercel -> API Backend Express
- **Fichiers ciblés :** `src/services/apiClient.ts`, `src/App.tsx`, `vercel.json`, `vite.config.ts`
- **Modifications envisagées :**
  - Créer un client API typé (`VITE_API_URL`) avec gestion d'erreurs structurées, jetons Auth et repli cache PWA/IndexedDB/localStorage hors-ligne.
  - Configurer `vercel.json` (front statique + `api/render.ts` Open Graph ou proxy `/api/*` vers le conteneur Railway/Render).
  - Conserver 100 % des fonctionnalités offline Workbox et des tests unitaires métier existants.

### Étape 5 : Tests, Build Docker & Alignement Documentaire (`§DOCS` & `§README`)
- **Fichiers ciblés :** `src/utils/*.test.ts`, `backend/**/*.test.ts`, `README.md`, `docs/architecture.md`, `docs/decisions_log.md`, `docs/deployment_guide.md`, `docs/environment_variables.md`, `docs/tasks_tracking.md`, `RAPPORT_AGENTS.md`
- **Vérifications :** Tests unitaires Zod + SQL + API, `compile_applet`, `lint_applet`, vérification `docker build`, tests Playwright E2E.

---

## 4. 🛡️ Matrice d'Impacts, Risques & Rollback

| Risque potentiel | Probabilité | Impact | Stratégie d'atténuation / Rollback |
| :--- | :---: | :---: | :--- |
| Rupture de l'aperçu AI Studio si le backend dépend d'une base PostgreSQL externe non provisionnée | Élevée | Critique | Conserver le fallback catalogue local/cache ou un mode adaptateur dual tant que `DATABASE_URL` n'est pas configurée, et tester en local via Docker/tests unitaires. |
| Perte des données/comptes actuellement présents dans Firestore | Moyenne | Élevé | Export JSON complet des collections Firestore (`products`, `shops`, `users`, `orders`) avant bascule + script de seed idempotent vers PostgreSQL. |
| Latence réseau Cross-Origin (Vercel <-> Railway/Render) | Faible | Moyen | Activer Upstash Redis cache + compression gzip + CORS strict ciblant uniquement le domaine Vercel. |
| Divergence d'authentification lors de la migration | Moyenne | Élevé | Trancher clairement l'arbitrage Auth (Option A : conserver Firebase Auth + JWT vérifié par Express vs Option B : Supabase Auth) avant de coder la couche Auth. |

- **Vérifications post-implémentation :**
  1. Tests unitaires & schémas Zod (`npx tsx --test`).
  2. Compilation complète via `compile_applet` et typage via `lint_applet`.
  3. Validation `docker build` (si Docker disponible) et tests E2E Playwright.
  4. Alignement complet `README.md`, `.env.example` et `docs/*`.

---

## 5. ✍️ ZONE D'ARBITRAGE & DÉCISION UTILISATEUR (VALIDÉE)

> **Validation confirmée :** L'utilisateur a tranché les arbitrages le `2026-12-19` et la migration complète a été implémentée et vérifiée (`53/53` tests unitaires, `tsc --noEmit`, `vite build`, `build:server`, checks HTTP & Playwright E2E).

### Décision Globale :
- [ ] **APPROUVÉ EN L'ÉTAT** — Démarrer la migration par étapes selon ce plan.
- [x] **APPROUVÉ AVEC AJUSTEMENTS** — Appliquer le plan avec les choix d'arbitrage ci-dessous.
- [ ] **DOCUMENTATION UNIQUEMENT POUR L'INSTANT** — Enregistrer cette stack cible dans l'architecture et garder Firebase fonctionnel en prévisualisation jusqu'à nouvel ordre.
- [ ] **MODIFICATIONS DU PLAN REQUISES** — Ajuster le périmètre avant tout codage.

### Arbitrages Spécifiques (Choix tranchés) :
1. **Hébergement PostgreSQL 16 + PostGIS :**
   - Choix validé : `[x] Supabase` / `[ ] Railway`
2. **Hébergement Backend Docker (Node 22 + Express) :**
   - Choix validé : `[x] Railway` / `[ ] Render`
3. **Stratégie d'Authentification pendant/après migration :**
   - `[ ] Option A` : Firebase Auth.
   - `[x] Option B + C (Hybride)` : Basculer vers **Supabase Auth / JWT autonome Express HS256** (`jose` + `scryptSync` + PostgreSQL `users`).
4. **ORM / Accès PostgreSQL :**
   - Choix validé : `[ ] Drizzle ORM + pg (typé)` / `[x] pg natif (SQL pur paramétré)`
5. **Ajout des dépendances critiques (`zod`, `pg`, `@types/pg`, `@upstash/redis`, `@supabase/supabase-js`, `jose`, `cors`, `@types/cors`, `helmet`) :**
   - Accord d'installation : `[x] Oui, approuvé` / `[ ] Non`

### Commentaires & Directives complémentaires de l'utilisateur :
```text
Base PostgreSQL 16 + PostGIS : Supabase
Backend Docker (Node >= 22 LTS + Express + Zod) : Railway
Authentification : basculer vers Supabase Auth / JWT autonome
```

**Horodatage de la validation utilisateur :** `2026-12-19`  
**Statut d'exécution :** `Implémenté et vérifié (2026-12-19T17:43:03-08:00)`
